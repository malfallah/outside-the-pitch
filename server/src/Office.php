<?php

declare(strict_types=1);

namespace OutsideThePitch;

/** What admins can see and change. */
final class Office
{
    public function __construct(private readonly Database $db)
    {
    }

    /** @return list<array<string, mixed>> */
    public function fans(): array
    {
        return array_map(
            Accounts::present(...),
            $this->db->rows("SELECT * FROM users WHERE role = 'fan' ORDER BY id DESC LIMIT 500"),
        );
    }

    public function updateFan(int $id, Input $in): void
    {
        $this->patch('users', $id, array_filter([
            'first_name' => $in->has('firstName') ? $in->text('firstName', 'First name', 60) : null,
            'last_name' => $in->has('lastName') ? $in->text('lastName', 'Last name', 60) : null,
            'points' => $in->has('points') ? $in->integer('points', 'Points', 0, 1_000_000) : null,
        ], static fn (mixed $v): bool => $v !== null));
    }

    public function deleteFan(int $id): void
    {
        $this->db->run("DELETE FROM users WHERE id = ? AND role = 'fan'", [$id]);
    }

    public function updateProduct(string $id, Input $in): void
    {
        $this->patch('products', $id, array_filter([
            'price' => $in->has('price') ? $in->integer('price', 'Price', 1, 10_000) : null,
            'stock' => $in->has('stock') ? $in->integer('stock', 'Stock', 0, 100_000) : null,
        ], static fn (mixed $v): bool => $v !== null));
    }

    /** @return list<array<string, mixed>> */
    public function feedback(): array
    {
        return array_map(static fn (array $f): array => [
            'id' => (int) $f['id'],
            'name' => $f['name'],
            'message' => $f['message'],
            'createdAt' => str_replace(' ', 'T', $f['created_at']) . 'Z',
        ], $this->db->rows(
            "SELECT f.*, CONCAT(u.first_name, ' ', u.last_name) AS name
             FROM feedback f JOIN users u ON u.id = f.user_id ORDER BY f.id DESC LIMIT 200",
        ));
    }

    /**
     * Table and column names are literals from this class. Only values come from the request.
     *
     * @param array<string, int|string> $fields
     */
    private function patch(string $table, int|string $id, array $fields): void
    {
        if (!$fields) {
            throw new ApiException('Nothing to update.');
        }
        $set = implode(', ', array_map(static fn (string $c): string => "{$c} = ?", array_keys($fields)));
        $this->db->run("UPDATE {$table} SET {$set} WHERE id = ?", [...array_values($fields), $id]);
    }
}
