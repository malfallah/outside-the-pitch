<?php

declare(strict_types=1);

namespace OutsideThePitch;

use DateTimeImmutable;

final class Shop
{
    public function __construct(
        private readonly Database $db,
        private readonly ClubData $data,
        private readonly Rules $rules,
    ) {
    }

    /** @return list<array<string, mixed>> */
    public function products(): array
    {
        return array_map(static fn (array $p): array => [
            'id' => $p['id'],
            'name' => $p['name'],
            'price' => (int) $p['price'],
            'wasPrice' => $p['was_price'] === null ? null : (int) $p['was_price'],
            'stock' => (int) $p['stock'],
            'blurb' => $p['blurb'],
        ], $this->db->rows('SELECT * FROM products ORDER BY position'));
    }

    /**
     * Prices, stock and points are all decided here. The browser only says what it wants.
     *
     * @return array<string, mixed>
     */
    public function checkout(int $userId, Input $in, DateTimeImmutable $now): array
    {
        $items = $in->list('items', 40);
        if (!$items) {
            throw new ApiException('Your bag is empty.');
        }
        $address = $in->text('address', 'Address', 200, false);

        return $this->db->transaction(function () use ($userId, $items, $address, $in, $now): array {
            $user = $this->db->row('SELECT points FROM users WHERE id = ? FOR UPDATE', [$userId]);
            $tickets = [];
            $lines = [];
            foreach ($items as $raw) {
                $item = new Input(is_array($raw) ? $raw : []);
                $qty = $item->integer('qty', 'Quantity', 1, 99);
                if ($item->text('kind', 'Item type', 10) === 'ticket') {
                    $matchId = $item->text('matchId', 'Match', 20);
                    $tickets[$matchId] = ($tickets[$matchId] ?? 0) + $qty;
                    if ($tickets[$matchId] > $this->rules->pricing['maxTicketsPerMatch']) {
                        throw new ApiException("You can buy up to {$this->rules->pricing['maxTicketsPerMatch']} tickets per match.");
                    }
                    $lines[] = $this->reserveTickets($matchId, $item->text('tier', 'Section', 10), $qty, $now);
                } else {
                    $lines[] = $this->reserveProduct($item, $qty);
                }
            }

            $subtotal = array_sum(array_map(static fn (array $l): int => $l['price'] * $l['qty'], $lines));
            $totals = $this->rules->priceOrder($subtotal, (int) $user['points'], $in->flag('usePoints'));
            $orderId = $this->db->insert(
                'INSERT INTO orders (user_id, address, subtotal, discount, total, points_used, points_earned, created_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                [
                    $userId, $address, $totals['subtotal'], $totals['discount'], $totals['total'],
                    $totals['pointsUsed'], $totals['pointsEarned'], gmdate('Y-m-d H:i:s', $now->getTimestamp()),
                ],
            );
            foreach ($lines as $line) {
                $this->db->run(
                    'INSERT INTO order_lines (order_id, label, qty, price) VALUES (?, ?, ?, ?)',
                    [$orderId, $line['label'], $line['qty'], $line['price']],
                );
            }
            $this->db->run(
                'UPDATE users SET points = ? WHERE id = ?',
                [(int) $user['points'] - $totals['pointsUsed'] + $totals['pointsEarned'], $userId],
            );

            return $this->orders('o.id = ?', $orderId)[0];
        });
    }

    /** @return array{label: string, qty: int, price: int} */
    private function reserveProduct(Input $item, int $qty): array
    {
        $product = $this->db->row(
            'SELECT * FROM products WHERE id = ? FOR UPDATE',
            [$item->text('id', 'Product', 30)],
        ) ?? throw new ApiException('One of the items is no longer sold.');
        if ((int) $product['stock'] < $qty) {
            throw new ApiException("Only {$product['stock']} left of {$product['name']}.");
        }
        $this->db->run('UPDATE products SET stock = stock - ? WHERE id = ?', [$qty, $product['id']]);
        $option = $item->text('option', 'Option', 30, false);

        return [
            'label' => $option === '' ? $product['name'] : "{$product['name']} ({$option})",
            'qty' => $qty,
            'price' => (int) $product['price'],
        ];
    }

    /** @return array{label: string, qty: int, price: int} */
    private function reserveTickets(string $matchId, string $tier, int $qty, DateTimeImmutable $now): array
    {
        $match = $this->data->openMatch($matchId, $now);
        if ($match['home'] !== ClubData::CLUB) {
            throw new ApiException('Tickets are only sold for home matches.');
        }
        $price = $this->rules->ticketPrice($match['competition'], $tier);
        $this->db->run('INSERT IGNORE INTO ticket_sales (match_id, tier) VALUES (?, ?)', [$matchId, $tier]);
        $updated = $this->db->run(
            'UPDATE ticket_sales SET sold = sold + ? WHERE match_id = ? AND tier = ? AND sold + ? <= ?',
            [$qty, $matchId, $tier, $qty, $this->rules->pricing['tierCapacity']],
        );
        if ($updated->rowCount() === 0) {
            throw new ApiException('That section is sold out.');
        }

        return [
            'label' => "Ticket v {$this->data->clubName($match['away'])}, {$tier} section",
            'qty' => $qty,
            'price' => $price,
        ];
    }

    /** @return list<array<string, mixed>> */
    public function ordersOf(int $userId): array
    {
        return $this->orders('o.user_id = ?', $userId);
    }

    /** @return list<array<string, mixed>> */
    public function allOrders(): array
    {
        return $this->orders('1 = ?', 1);
    }

    /**
     * @param string $where a fixed condition from this class, never user input
     * @return list<array<string, mixed>>
     */
    private function orders(string $where, int $param): array
    {
        $rows = $this->db->rows(
            "SELECT o.*, CONCAT(u.first_name, ' ', u.last_name) AS fan
             FROM orders o JOIN users u ON u.id = o.user_id WHERE {$where} ORDER BY o.id DESC LIMIT 200",
            [$param],
        );
        if (!$rows) {
            return [];
        }
        $ids = array_column($rows, 'id');
        $marks = implode(',', array_fill(0, count($ids), '?'));
        $lines = [];
        foreach ($this->db->rows("SELECT * FROM order_lines WHERE order_id IN ({$marks}) ORDER BY id", $ids) as $l) {
            $lines[$l['order_id']][] = ['label' => $l['label'], 'qty' => (int) $l['qty'], 'price' => (int) $l['price']];
        }

        return array_map(static fn (array $o): array => [
            'id' => (int) $o['id'],
            'userId' => (int) $o['user_id'],
            'fan' => $o['fan'],
            'createdAt' => str_replace(' ', 'T', $o['created_at']) . 'Z',
            'lines' => $lines[$o['id']] ?? [],
            'subtotal' => (int) $o['subtotal'],
            'discount' => (int) $o['discount'],
            'total' => (int) $o['total'],
            'pointsUsed' => (int) $o['points_used'],
            'pointsEarned' => (int) $o['points_earned'],
        ], $rows);
    }
}
