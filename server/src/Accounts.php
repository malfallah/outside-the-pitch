<?php

declare(strict_types=1);

namespace OutsideThePitch;

final class Accounts
{
    private const MAX_FAILURES = 10;

    /** @param callable(string $email, string $token): void $sendReset */
    public function __construct(private readonly Database $db, private $sendReset)
    {
    }

    /** @return array<string, mixed>|null */
    public function find(int $id): ?array
    {
        $row = $this->db->row('SELECT * FROM users WHERE id = ?', [$id]);

        return $row ? self::present($row) : null;
    }

    /** @return array<string, mixed> */
    public static function present(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'firstName' => $row['first_name'],
            'lastName' => $row['last_name'],
            'email' => $row['email'],
            'phone' => $row['phone'],
            'address' => $row['address'],
            'bio' => $row['bio'],
            'points' => (int) $row['points'],
            'role' => $row['role'],
        ];
    }

    /** @return array<string, mixed> */
    public function register(Input $in, string $role = 'fan'): array
    {
        $values = [
            $role,
            $in->text('firstName', 'First name', 60),
            $in->text('lastName', 'Last name', 60),
            $in->email(),
            password_hash($in->newPassword(), PASSWORD_DEFAULT),
        ];
        try {
            $id = $this->db->insert(
                'INSERT INTO users (role, first_name, last_name, email, password_hash) VALUES (?, ?, ?, ?, ?)',
                $values,
            );
        } catch (\PDOException $e) {
            throw self::isDuplicate($e) ? new ApiException('That email already has an account.', 409) : $e;
        }

        return $this->find($id);
    }

    /** @return array<string, mixed> */
    public function login(Input $in, string $ip): array
    {
        $email = $in->email();
        $since = gmdate('Y-m-d H:i:s', time() - 900);
        $failures = $this->db->row(
            'SELECT COUNT(*) AS n FROM login_attempts WHERE (email = ? OR ip = ?) AND attempted_at > ?',
            [$email, $ip, $since],
        );
        if ((int) $failures['n'] >= self::MAX_FAILURES) {
            throw new ApiException('Too many attempts. Wait 15 minutes and try again.', 429);
        }

        $row = $this->db->row('SELECT * FROM users WHERE email = ?', [$email]);
        // Unknown emails get a check of the same cost, so the response time does not reveal which exist
        $hash = $row['password_hash'] ?? sprintf('$2y$%02d$', PASSWORD_BCRYPT_DEFAULT_COST) . str_repeat('.', 53);
        if (!password_verify($in->password(), $hash) || !$row) {
            $this->db->run(
                'INSERT INTO login_attempts (email, ip, attempted_at) VALUES (?, ?, ?)',
                [$email, $ip, gmdate('Y-m-d H:i:s')],
            );
            throw new ApiException('Email and password do not match.', 401);
        }
        $this->db->run('DELETE FROM login_attempts WHERE email = ?', [$email]);

        return self::present($row);
    }

    public function requestReset(Input $in): void
    {
        $user = $this->db->row('SELECT id, email FROM users WHERE email = ?', [$in->email()]);
        if (!$user) {
            return;
        }
        $token = bin2hex(random_bytes(32));
        $this->db->run('DELETE FROM password_resets WHERE user_id = ?', [$user['id']]);
        $this->db->run(
            'INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?, ?, ?)',
            [hash('sha256', $token), $user['id'], gmdate('Y-m-d H:i:s', time() + 3600)],
        );
        ($this->sendReset)($user['email'], $token);
    }

    public function resetPassword(Input $in): void
    {
        $hash = password_hash($in->newPassword(), PASSWORD_DEFAULT);
        $token = hash('sha256', $in->text('token', 'Token', 100));
        $this->db->transaction(function () use ($hash, $token): void {
            $reset = $this->db->row(
                'SELECT user_id FROM password_resets WHERE token_hash = ? AND expires_at > ? FOR UPDATE',
                [$token, gmdate('Y-m-d H:i:s')],
            );
            if (!$reset) {
                throw new ApiException('This reset link has expired. Ask for a new one.');
            }
            $this->db->run('UPDATE users SET password_hash = ? WHERE id = ?', [$hash, $reset['user_id']]);
            $this->db->run('DELETE FROM password_resets WHERE user_id = ?', [$reset['user_id']]);
        });
    }

    /** @return array<string, mixed> */
    public function updateProfile(int $id, Input $in): array
    {
        $this->db->run(
            'UPDATE users SET first_name = ?, last_name = ?, phone = ?, address = ?, bio = ? WHERE id = ?',
            [
                $in->text('firstName', 'First name', 60),
                $in->text('lastName', 'Last name', 60),
                $in->text('phone', 'Phone', 30, false),
                $in->text('address', 'Address', 200, false),
                $in->text('bio', 'Bio', 200, false),
                $id,
            ],
        );

        return $this->find($id);
    }

    public static function isDuplicate(\PDOException $e): bool
    {
        return ($e->errorInfo[1] ?? null) === 1062;
    }
}
