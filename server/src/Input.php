<?php

declare(strict_types=1);

namespace OutsideThePitch;

/** Typed access to a decoded JSON body. */
final class Input
{
    /** @param array<string, mixed> $data */
    public function __construct(private readonly array $data)
    {
    }

    public function text(string $key, string $label, int $max, bool $required = true): string
    {
        $value = $this->data[$key] ?? '';
        if (!is_string($value)) {
            throw new ApiException("{$label} is not valid.");
        }
        $value = trim($value);
        if ($required && $value === '') {
            throw new ApiException("{$label} is required.");
        }
        if (mb_strlen($value) > $max) {
            throw new ApiException("{$label} can be at most {$max} characters.");
        }

        return $value;
    }

    public function email(): string
    {
        $email = mb_strtolower($this->text('email', 'Email', 190));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new ApiException('That email address is not valid.');
        }

        return $email;
    }

    public function newPassword(): string
    {
        $password = $this->data['password'] ?? null;
        if (!is_string($password) || mb_strlen($password) < 8) {
            throw new ApiException('Use at least 8 characters for your password.');
        }
        if (strlen($password) > 72) {
            throw new ApiException('Use a password of at most 72 characters.');
        }

        return $password;
    }

    public function password(): string
    {
        return is_string($this->data['password'] ?? null) ? $this->data['password'] : '';
    }

    public function integer(string $key, string $label, int $min, int $max): int
    {
        $value = $this->data[$key] ?? null;
        if (!is_int($value) || $value < $min || $value > $max) {
            throw new ApiException("{$label} must be a whole number from {$min} to {$max}.");
        }

        return $value;
    }

    public function flag(string $key): bool
    {
        return ($this->data[$key] ?? false) === true;
    }

    /** @return array{int, int} */
    public function score(string $key): array
    {
        $score = $this->data[$key] ?? null;
        if (!is_array($score) || array_keys($score) !== [0, 1]) {
            throw new ApiException('Enter a score from 0 to 20.');
        }
        foreach ($score as $goals) {
            if (!is_int($goals) || $goals < 0 || $goals > 20) {
                throw new ApiException('Enter a score from 0 to 20.');
            }
        }

        return $score;
    }

    /** @return list<mixed> */
    public function list(string $key, int $max): array
    {
        $value = $this->data[$key] ?? null;
        if (!is_array($value) || !array_is_list($value) || count($value) > $max) {
            throw new ApiException('The request is not valid.', 400);
        }

        return $value;
    }

    public function has(string $key): bool
    {
        return array_key_exists($key, $this->data);
    }
}
