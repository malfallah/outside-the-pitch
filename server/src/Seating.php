<?php

declare(strict_types=1);

namespace OutsideThePitch;

/** Knows which seats exist. Mirrors src/lib/seating.ts and shares its plan through data/seating.json. */
final class Seating
{
    /** @param array<string, mixed> $plan */
    public function __construct(private readonly array $plan)
    {
    }

    /**
     * Reads an id such as "207-5-12": block 207, row 5, seat 12.
     *
     * @return array{tier: string, block: int, row: int, number: int}|null
     */
    public function parse(string $id): ?array
    {
        if (!preg_match('/^([1-9]\d\d)-([1-9]\d?)-([1-9]\d?)$/D', $id, $m)) {
            return null;
        }
        [$block, $row, $number] = [(int) $m[1], (int) $m[2], (int) $m[3]];
        $kind = $this->plan['blocks'][$block % 100 - 1] ?? null;
        foreach ($this->plan['tiers'] as $tier => $shape) {
            if ($kind === null || $shape['hundred'] !== intdiv($block, 100) || $row > $shape['rows']) {
                continue;
            }
            $seats = is_array($shape[$kind]) ? $shape[$kind][$row - 1] : $shape[$kind];

            return $number <= $seats ? ['tier' => $tier, 'block' => $block, 'row' => $row, 'number' => $number] : null;
        }

        return null;
    }
}
