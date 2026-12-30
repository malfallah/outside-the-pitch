<?php

declare(strict_types=1);

namespace OutsideThePitch;

use DateTimeImmutable;
use DateTimeZone;

/** Reads the JSON files in /data that the website uses too. */
final class ClubData
{
    public const CLUB = 'RMA';

    /** @var array<string, mixed> */
    private array $cache = [];

    public function __construct(private readonly string $directory)
    {
    }

    public function load(string $name): mixed
    {
        return $this->cache[$name] ??= json_decode(
            (string) file_get_contents("{$this->directory}/{$name}.json"),
            true,
            flags: JSON_THROW_ON_ERROR,
        );
    }

    /** @return array<string, mixed> */
    public function match(string $id): array
    {
        foreach ($this->load('season')['matches'] as $match) {
            if ($match['id'] === $id) {
                return $match;
            }
        }
        throw new ApiException('That match does not exist.', 404);
    }

    /** @return array<string, mixed> */
    public function openMatch(string $id, DateTimeImmutable $now): array
    {
        $match = $this->match($id);
        if ($match['score'] !== null || self::kickoff($match) <= $now) {
            throw new ApiException('That match has already started.');
        }

        return $match;
    }

    /** Matches without a confirmed time are treated as 21:00 in Madrid. */
    public static function kickoff(array $match): DateTimeImmutable
    {
        return new DateTimeImmutable(
            "{$match['date']} " . ($match['time'] ?? '21:00'),
            new DateTimeZone('Europe/Madrid'),
        );
    }

    public function clubName(string $code): string
    {
        return $this->load('clubs')[$code]['name'];
    }
}
