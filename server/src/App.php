<?php

declare(strict_types=1);

namespace OutsideThePitch;

use DateTimeImmutable;

/** Maps a request to a service. Session state comes in as an array so tests can run without HTTP. */
final class App
{
    private readonly Accounts $accounts;
    private readonly Shop $shop;
    private readonly Matchday $matchday;
    private readonly Office $office;

    /**
     * @param array<string, mixed> $session
     * @param callable(string, string): void $sendReset
     */
    public function __construct(
        Database $db,
        ClubData $data,
        private array &$session,
        callable $sendReset,
        private readonly ?DateTimeImmutable $clock = null,
    ) {
        $rules = new Rules($data->load('pricing'));
        $this->accounts = new Accounts($db, $sendReset);
        $this->shop = new Shop($db, $data, $rules, new Seating($data->load('seating')));
        $this->matchday = new Matchday($db, $data, $rules);
        $this->office = new Office($db);
        $this->session['csrf'] ??= bin2hex(random_bytes(32));
    }

    public function csrfToken(): string
    {
        return $this->session['csrf'];
    }

    /** @param array<string, mixed> $body */
    public function handle(string $method, string $path, array $body, string $csrf, string $ip): mixed
    {
        if ($method !== 'GET' && !hash_equals($this->session['csrf'], $csrf)) {
            throw new ApiException('Your session has expired. Reload the page and try again.', 403);
        }
        $in = new Input($body);
        $now = $this->clock ?? new DateTimeImmutable();

        foreach ($this->routes($in, $now, $ip) as $route => $action) {
            [$verb, $pattern] = explode(' ', $route, 2);
            $regex = '#^' . preg_replace(['/:int/', '/:id/'], ['(\d{1,9})', '([a-z0-9-]{1,30})'], $pattern) . '$#';
            if ($verb === $method && preg_match($regex, $path, $m)) {
                return $action(...array_slice($m, 1));
            }
        }
        throw new ApiException('Not found.', 404);
    }

    /** @return array<string, callable> */
    private function routes(Input $in, DateTimeImmutable $now, string $ip): array
    {
        return [
            'GET /me' => fn () => $this->user(),
            'PATCH /me' => fn () => $this->accounts->updateProfile($this->userId(), $in),
            'POST /register' => fn () => $this->enter($this->accounts->register($in)),
            'POST /login' => fn () => $this->enter($this->accounts->login($in, $ip)),
            'POST /logout' => function (): void {
                $this->session = ['csrf' => bin2hex(random_bytes(32)), 'renew' => true];
            },
            'POST /password/forgot' => fn () => $this->accounts->requestReset($in),
            'POST /password/reset' => fn () => $this->accounts->resetPassword($in),

            'GET /products' => fn () => $this->shop->products(),
            'GET /orders' => fn () => $this->shop->ordersOf($this->userId()),
            'POST /orders' => fn () => $this->shop->checkout($this->userId(), $in, $now),

            'GET /matches/:id/seats' => fn (string $id) => $this->shop->takenSeats($id),
            'GET /predictions' => fn () => $this->matchday->predictions($this->userId()),
            'POST /predictions' => fn () => $this->matchday->predict($this->userId(), $in, $now),
            'GET /matches/:id/rides' => fn (string $id) => $this->matchday->rides($id, $this->user()['id'] ?? null),
            'POST /matches/:id/rides' => fn (string $id) => $this->matchday->offerRide($this->userId(), $id, $in, $now),
            'POST /rides/:int/passengers' => fn (string $id) => $this->matchday->joinRide($this->userId(), (int) $id, $in, $now),
            'GET /quiz/:int/:int' => fn (string $y, string $w) => $this->matchday->quizResult($this->userId(), (int) $y, (int) $w),
            'POST /quiz/:int/:int' => fn (string $y, string $w) => $this->matchday->submitQuiz($this->userId(), (int) $y, (int) $w, $in, $now),
            'POST /feedback' => fn () => $this->matchday->sendFeedback($this->userId(), $in),

            'GET /admin/fans' => $this->admin(fn () => $this->office->fans()),
            'PATCH /admin/fans/:int' => $this->admin(fn (string $id) => $this->office->updateFan((int) $id, $in)),
            'DELETE /admin/fans/:int' => $this->admin(fn (string $id) => $this->office->deleteFan((int) $id)),
            'PATCH /admin/products/:id' => $this->admin(fn (string $id) => $this->office->updateProduct($id, $in)),
            'GET /admin/orders' => $this->admin(fn () => $this->shop->allOrders()),
            'GET /admin/feedback' => $this->admin(fn () => $this->office->feedback()),
            'POST /admin/matches/:id/settle' => $this->admin(fn (string $id) => $this->matchday->settle($id, $in)),
        ];
    }

    private function admin(callable $action): callable
    {
        return function (string ...$args) use ($action): mixed {
            $this->userId();
            if ($this->user()['role'] !== 'admin') {
                throw new ApiException('Only admins can do that.', 403);
            }

            return $action(...$args);
        };
    }

    /** @return array<string, mixed>|null */
    private function user(): ?array
    {
        return isset($this->session['user']) ? $this->accounts->find($this->session['user']) : null;
    }

    private function userId(): int
    {
        return $this->user()['id'] ?? throw new ApiException('Log in first.', 401);
    }

    /**
     * @param array<string, mixed> $user
     * @return array<string, mixed>
     */
    private function enter(array $user): array
    {
        // `renew` tells the front controller to issue a new session id
        $this->session = ['csrf' => bin2hex(random_bytes(32)), 'user' => $user['id'], 'renew' => true];

        return $user;
    }
}
