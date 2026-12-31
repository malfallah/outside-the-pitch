<?php

declare(strict_types=1);

namespace OutsideThePitch\Tests;

use DateTimeImmutable;
use OutsideThePitch\Accounts;
use OutsideThePitch\ApiException;
use OutsideThePitch\App;
use OutsideThePitch\ClubData;
use OutsideThePitch\Database;
use OutsideThePitch\Input;
use PHPUnit\Framework\TestCase;

/** Runs against the database from DB_*. It empties the tables, so point it at a test database. */
final class ApiTest extends TestCase
{
    private static Database $db;
    private array $session = [];
    private ?string $resetToken = null;

    public static function setUpBeforeClass(): void
    {
        if (!str_ends_with((string) getenv('DB_NAME'), '_test')) {
            self::markTestSkipped('Set DB_NAME to a database ending in _test.');
        }
        Database::fromEnvironment()->runScript((string) file_get_contents(__DIR__ . '/../database/schema.sql'));
        self::$db = Database::fromEnvironment();
    }

    protected function setUp(): void
    {
        foreach (['users', 'products', 'sold_seats', 'login_attempts'] as $table) {
            self::$db->run("DELETE FROM {$table}");
        }
        self::$db->run("INSERT INTO products VALUES ('scarf', 0, 'Supporters scarf', '', 18, NULL, 3)");
        $this->session = [];
    }

    private function call(string $method, string $path, array $body = [], ?string $csrf = null): mixed
    {
        $app = new App(
            self::$db,
            new ClubData(__DIR__ . '/../../data'),
            $this->session,
            function (string $email, string $token): void {
                $this->resetToken = $token;
            },
            new DateTimeImmutable('2026-12-30 12:00 UTC'),
        );

        return $app->handle($method, $path, $body, $csrf ?? $app->csrfToken(), '127.0.0.1');
    }

    private function join(string $email = 'fan@example.com'): array
    {
        return $this->call('POST', '/register', [
            'firstName' => 'Test', 'lastName' => 'Fan', 'email' => $email, 'password' => 'longenough',
        ]);
    }

    private function assertFails(string $message, callable $call): void
    {
        try {
            $call();
        } catch (ApiException $e) {
            self::assertStringContainsString($message, $e->getMessage());

            return;
        }
        self::fail("Expected: {$message}");
    }

    public function testRejectsWritesWithoutTheCsrfToken(): void
    {
        $this->assertFails('session has expired', fn () => $this->call('POST', '/logout', csrf: 'wrong'));
    }

    public function testAccounts(): void
    {
        $user = $this->join();
        self::assertArrayNotHasKey('password_hash', $user);
        self::assertSame($user, $this->call('GET', '/me'));
        $this->assertFails('already has an account', fn () => $this->join('FAN@example.com'));
        $this->call('POST', '/logout');
        self::assertNull($this->call('GET', '/me'));
        $this->assertFails('do not match', fn () => $this->call('POST', '/login', ['email' => 'fan@example.com', 'password' => "' OR '1'='1"]));
        self::assertSame($user['id'], $this->call('POST', '/login', ['email' => 'fan@example.com', 'password' => 'longenough'])['id']);
    }

    public function testBlocksRepeatedWrongPasswords(): void
    {
        $this->join();
        for ($i = 0; $i < 10; $i++) {
            $this->assertFails('do not match', fn () => $this->call('POST', '/login', ['email' => 'fan@example.com', 'password' => 'nope']));
        }
        $this->assertFails('Too many', fn () => $this->call('POST', '/login', ['email' => 'fan@example.com', 'password' => 'longenough']));
    }

    public function testResetLinkWorksOnce(): void
    {
        $this->join();
        $this->call('POST', '/password/forgot', ['email' => 'fan@example.com']);
        $body = ['token' => $this->resetToken, 'password' => 'brand-new-one'];
        $this->call('POST', '/password/reset', $body);
        $this->assertFails('expired', fn () => $this->call('POST', '/password/reset', $body));
        self::assertNotNull($this->call('POST', '/login', ['email' => 'fan@example.com', 'password' => 'brand-new-one']));
    }

    public function testCheckoutPricesOnTheServerAndRollsBack(): void
    {
        $this->join();
        $ticket = ['kind' => 'ticket', 'matchId' => 'liga-18', 'seat' => '207-5-12', 'qty' => 1, 'price' => 1];
        $next = ['seat' => '207-5-13'] + $ticket;
        $scarf = ['kind' => 'product', 'id' => 'scarf', 'qty' => 1];
        $order = $this->call('POST', '/orders', ['items' => [$ticket, $next, $scarf], 'usePoints' => false, 'address' => '']);
        self::assertSame(978, $order['total']);
        self::assertCount(3, $order['lines']);
        self::assertSame(['207-5-12', '207-5-13'], $this->call('GET', '/matches/liga-18/seats'));
        self::assertSame(200, $this->call('GET', '/me')['points']);

        $free = ['seat' => '207-6-1'] + $ticket;
        $this->assertFails('Only 2 left', fn () => $this->call('POST', '/orders', ['items' => [$free, ['qty' => 9] + $scarf]]));
        self::assertCount(2, $this->call('GET', '/matches/liga-18/seats'));
        $this->assertFails('just been taken', fn () => $this->call('POST', '/orders', ['items' => [$ticket]]));
        $this->assertFails('just been taken', fn () => $this->call('POST', '/orders', ['items' => [$free, $free]]));
        $seven = array_map(static fn (int $n): array => ['seat' => "207-6-{$n}"] + $ticket, range(1, 7));
        $this->assertFails('up to 6', fn () => $this->call('POST', '/orders', ['items' => $seven]));
        foreach (['207-15-1', '207-5-25', '223-1-1', '407-1-1', '207-5-0'] as $fake) {
            $this->assertFails('does not exist', fn () => $this->call('POST', '/orders', ['items' => [['seat' => $fake] + $ticket]]));
        }
        $this->assertFails('one seat', fn () => $this->call('POST', '/orders', ['items' => [['qty' => 2] + $free]]));
        $this->assertFails('home matches', fn () => $this->call('POST', '/orders', ['items' => [['matchId' => 'liga-20'] + $free]]));

        $pair = [$free, ['seat' => '207-6-2'] + $ticket];
        $cheaper = $this->call('POST', '/orders', ['items' => $pair, 'usePoints' => true, 'address' => '']);
        self::assertSame([50, 910], [$cheaper['discount'], $cheaper['total']]);
    }

    public function testPredictionsPayOnce(): void
    {
        $fan = $this->join();
        $this->call('POST', '/predictions', ['matchId' => 'liga-18', 'guess' => [2, 0]]);
        $this->assertFails('already predicted', fn () => $this->call('POST', '/predictions', ['matchId' => 'liga-18', 'guess' => [3, 0]]));
        $this->assertFails('already started', fn () => $this->call('POST', '/predictions', ['matchId' => 'liga-1', 'guess' => [3, 0]]));
        $this->assertFails('Only admins', fn () => $this->call('POST', '/admin/matches/liga-18/settle', ['score' => [2, 0]]));

        $admin = (new Accounts(self::$db, static fn () => null))->register(new Input([
            'firstName' => 'A', 'lastName' => 'B', 'email' => 'admin@example.com', 'password' => 'longenough',
        ]), 'admin');
        $this->session['user'] = $admin['id'];
        self::assertSame(1, $this->call('POST', '/admin/matches/liga-18/settle', ['score' => [2, 0]]));
        self::assertSame(0, $this->call('POST', '/admin/matches/liga-18/settle', ['score' => [2, 0]]));
        $this->session['user'] = $fan['id'];
        self::assertSame(700, $this->call('GET', '/me')['points']);
    }

    public function testRidesKeepPhoneNumbersPrivate(): void
    {
        $driver = $this->join();
        $this->call('POST', '/matches/liga-18/rides', ['from' => 'Segovia', 'seats' => 1]);
        $this->join('two@example.com');
        $id = $this->call('GET', '/matches/liga-18/rides')[0]['id'];
        $this->call('POST', "/rides/{$id}/passengers", ['phone' => '600 000 000']);
        $ride = $this->call('GET', '/matches/liga-18/rides')[0];
        self::assertTrue($ride['joined']);
        self::assertSame([], $ride['passengers']);
        $this->join('three@example.com');
        $this->assertFails('full', fn () => $this->call('POST', "/rides/{$id}/passengers", ['phone' => '1']));
        $this->session['user'] = $driver['id'];
        self::assertSame('600 000 000', $this->call('GET', '/matches/liga-18/rides')[0]['passengers'][0]['phone']);
    }

    public function testQuizCountsOncePerWeek(): void
    {
        $this->join();
        $questions = json_decode((string) file_get_contents(__DIR__ . '/../../data/challenges.json'), true)[52]['questions'];
        $answers = array_column($questions, 'answer');
        self::assertSame(['correct' => 5, 'points' => 200], $this->call('POST', '/quiz/2026/53', ['answers' => $answers]));
        $this->assertFails('already played', fn () => $this->call('POST', '/quiz/2026/53', ['answers' => $answers]));
        $this->assertFails('closed', fn () => $this->call('POST', '/quiz/2027/1', ['answers' => $answers]));
    }
}
