<?php

declare(strict_types=1);

namespace OutsideThePitch;

/** Points and pricing. Mirrors src/lib/rules.ts and shares its numbers through data/pricing.json. */
final class Rules
{
    /** @param array<string, mixed> $pricing */
    public function __construct(public readonly array $pricing)
    {
    }

    public function ticketPrice(string $competition, string $tier): int
    {
        return $this->pricing['tickets'][$competition][$tier]
            ?? throw new ApiException('That section does not exist.');
    }

    /** @return array{subtotal: int, pointsUsed: int, discount: int, total: int, pointsEarned: int} */
    public function priceOrder(int $subtotal, int $balance, bool $usePoints): array
    {
        $p = $this->pricing['points'];
        $blocks = $usePoints
            ? min(intdiv($balance, $p['redeemBlock']), intdiv($subtotal, $p['redeemValue']))
            : 0;
        $discount = $blocks * $p['redeemValue'];
        $total = $subtotal - $discount;

        return [
            'subtotal' => $subtotal,
            'pointsUsed' => $blocks * $p['redeemBlock'],
            'discount' => $discount,
            'total' => $total,
            'pointsEarned' => intdiv($total, $p['spendBlock']) * $p['spendReward'],
        ];
    }

    /**
     * @param array{int, int} $guess
     * @param array{int, int} $result
     */
    public function predictionReward(array $guess, array $result): int
    {
        return $guess === $result ? $this->pricing['points']['exactPrediction'] : 0;
    }
}
