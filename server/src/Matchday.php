<?php

declare(strict_types=1);

namespace OutsideThePitch;

use DateTimeImmutable;
use DateTimeZone;

/** Predictions, shared rides, the weekly quiz and feedback. */
final class Matchday
{
    public function __construct(
        private readonly Database $db,
        private readonly ClubData $data,
        private readonly Rules $rules,
    ) {
    }

    /** @return list<array<string, mixed>> */
    public function predictions(int $userId): array
    {
        return array_map(static fn (array $p): array => [
            'matchId' => $p['match_id'],
            'guess' => [(int) $p['home_goals'], (int) $p['away_goals']],
            'awarded' => $p['awarded'] === null ? null : (int) $p['awarded'],
        ], $this->db->rows('SELECT * FROM predictions WHERE user_id = ?', [$userId]));
    }

    public function predict(int $userId, Input $in, DateTimeImmutable $now): void
    {
        $match = $this->data->openMatch($in->text('matchId', 'Match', 20), $now);
        [$home, $away] = $in->score('guess');
        $this->insertOnce(
            'INSERT INTO predictions (user_id, match_id, home_goals, away_goals) VALUES (?, ?, ?, ?)',
            [$userId, $match['id'], $home, $away],
            'You already predicted this match.',
        );
    }

    /** Pays out every open prediction for a match and returns the number of winners. */
    public function settle(string $matchId, Input $in): int
    {
        $match = $this->data->match($matchId);
        $result = $in->score('score');

        return $this->db->transaction(function () use ($match, $result): int {
            $winners = 0;
            $open = $this->db->rows(
                'SELECT * FROM predictions WHERE match_id = ? AND awarded IS NULL FOR UPDATE',
                [$match['id']],
            );
            foreach ($open as $p) {
                $reward = $this->rules->predictionReward([(int) $p['home_goals'], (int) $p['away_goals']], $result);
                $this->db->run(
                    'UPDATE predictions SET awarded = ? WHERE user_id = ? AND match_id = ?',
                    [$reward, $p['user_id'], $match['id']],
                );
                if ($reward > 0) {
                    $this->addPoints((int) $p['user_id'], $reward);
                    $winners++;
                }
            }

            return $winners;
        });
    }

    /** @return list<array<string, mixed>> */
    public function rides(string $matchId, ?int $viewerId): array
    {
        $rides = $this->db->rows(
            "SELECT r.*, CONCAT(u.first_name, ' ', u.last_name) AS driver
             FROM rides r JOIN users u ON u.id = r.driver_id WHERE r.match_id = ? ORDER BY r.id",
            [$matchId],
        );
        $passengers = [];
        $all = $this->db->rows(
            "SELECT p.*, CONCAT(u.first_name, ' ', u.last_name) AS name
             FROM ride_passengers p
             JOIN rides r ON r.id = p.ride_id
             JOIN users u ON u.id = p.user_id
             WHERE r.match_id = ?",
            [$matchId],
        );
        foreach ($all as $p) {
            $passengers[$p['ride_id']][] = $p;
        }

        return array_map(static function (array $r) use ($passengers, $viewerId): array {
            $aboard = $passengers[$r['id']] ?? [];
            $isDriver = (int) $r['driver_id'] === $viewerId;

            return [
                'id' => (int) $r['id'],
                'matchId' => $r['match_id'],
                'driverId' => (int) $r['driver_id'],
                'driver' => $r['driver'],
                'from' => $r['leaving_from'],
                'seats' => (int) $r['seats'],
                'taken' => count($aboard),
                'joined' => in_array($viewerId, array_map('intval', array_column($aboard, 'user_id')), true),
                // Phone numbers go to the driver and nobody else
                'passengers' => $isDriver
                    ? array_map(static fn (array $p): array => ['name' => $p['name'], 'phone' => $p['phone']], $aboard)
                    : [],
            ];
        }, $rides);
    }

    public function offerRide(int $userId, string $matchId, Input $in, DateTimeImmutable $now): void
    {
        $this->data->openMatch($matchId, $now);
        $this->insertOnce(
            'INSERT INTO rides (match_id, driver_id, leaving_from, seats) VALUES (?, ?, ?, ?)',
            [$matchId, $userId, $in->text('from', 'Town', 60), $in->integer('seats', 'Seats', 1, 8)],
            'You already offer a ride to this match.',
        );
    }

    public function joinRide(int $userId, int $rideId, Input $in, DateTimeImmutable $now): void
    {
        $phone = $in->text('phone', 'Phone number', 30);
        $this->db->transaction(function () use ($userId, $rideId, $phone, $now): void {
            $ride = $this->db->row('SELECT * FROM rides WHERE id = ? FOR UPDATE', [$rideId])
                ?? throw new ApiException('That ride is no longer offered.', 404);
            $this->data->openMatch($ride['match_id'], $now);
            if ((int) $ride['driver_id'] === $userId) {
                throw new ApiException('This is your own ride.');
            }
            $taken = $this->db->row('SELECT COUNT(*) AS n FROM ride_passengers WHERE ride_id = ?', [$rideId]);
            if ((int) $taken['n'] >= (int) $ride['seats']) {
                throw new ApiException('This car is full.');
            }
            $this->insertOnce(
                'INSERT INTO ride_passengers (ride_id, user_id, phone) VALUES (?, ?, ?)',
                [$rideId, $userId, $phone],
                'You already have a seat in this car.',
            );
        });
    }

    /** @return array{correct: int, points: int}|null */
    public function quizResult(int $userId, int $year, int $week): ?array
    {
        $row = $this->db->row(
            'SELECT correct, points FROM quiz_results WHERE user_id = ? AND year = ? AND week = ?',
            [$userId, $year, $week],
        );

        return $row ? ['correct' => (int) $row['correct'], 'points' => (int) $row['points']] : null;
    }

    /** @return array{correct: int, points: int} */
    public function submitQuiz(int $userId, int $year, int $week, Input $in, DateTimeImmutable $now): array
    {
        $utc = $now->setTimezone(new DateTimeZone('UTC'));
        if ((int) $utc->format('o') !== $year || (int) $utc->format('W') !== $week) {
            throw new ApiException('This quiz has closed. Reload for the new one.');
        }
        $answers = $in->list('answers', 10);
        $correct = 0;
        foreach ($this->data->load('challenges')[$week - 1]['questions'] as $i => $question) {
            $correct += ($answers[$i] ?? null) === $question['answer'] ? 1 : 0;
        }
        $points = $correct * $this->rules->pricing['points']['quizPerCorrect'];
        $this->db->transaction(function () use ($userId, $year, $week, $correct, $points): void {
            $this->insertOnce(
                'INSERT INTO quiz_results (user_id, year, week, correct, points) VALUES (?, ?, ?, ?, ?)',
                [$userId, $year, $week, $correct, $points],
                'You already played this week.',
            );
            $this->addPoints($userId, $points);
        });

        return ['correct' => $correct, 'points' => $points];
    }

    public function sendFeedback(int $userId, Input $in): void
    {
        $this->db->run(
            'INSERT INTO feedback (user_id, message, created_at) VALUES (?, ?, ?)',
            [$userId, $in->text('message', 'Message', 1000), gmdate('Y-m-d H:i:s')],
        );
    }

    private function addPoints(int $userId, int $points): void
    {
        $this->db->run('UPDATE users SET points = points + ? WHERE id = ?', [$points, $userId]);
    }

    private function insertOnce(string $sql, array $params, string $message): void
    {
        try {
            $this->db->run($sql, $params);
        } catch (\PDOException $e) {
            throw Accounts::isDuplicate($e) ? new ApiException($message, 409) : $e;
        }
    }
}
