<?php

declare(strict_types=1);

use OutsideThePitch\ApiException;
use OutsideThePitch\App;
use OutsideThePitch\ClubData;
use OutsideThePitch\Database;

require __DIR__ . '/../vendor/autoload.php';

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

session_set_cookie_params([
    'httponly' => true,
    'samesite' => 'Lax',
    'secure' => ($_SERVER['HTTPS'] ?? '') === 'on',
    'path' => '/',
]);
session_name('otp_session');
session_start(['use_strict_mode' => true]);

$sendReset = static function (string $email, string $token): void {
    $link = rtrim(getenv('APP_URL') ?: 'http://localhost:5173/Fan-s-Football-Club-Website', '/') . '/reset?token=' . $token;
    $sent = mail(
        $email,
        'Reset your Outside the Pitch password',
        "Choose a new password here:\n\n{$link}\n\nThe link works for one hour. If you did not ask for it, ignore this email.",
    );
    if (!$sent) {
        error_log('Password reset email could not be sent. Check the mail setup.');
    }
};

try {
    $path = (string) parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
    $path = preg_replace('#^/api(?=/)#', '', $path);
    $body = json_decode((string) file_get_contents('php://input'), true);

    $app = new App(Database::fromEnvironment(), new ClubData(__DIR__ . '/../../data'), $_SESSION, $sendReset);
    $result = $app->handle(
        $_SERVER['REQUEST_METHOD'],
        $path,
        is_array($body) ? $body : [],
        $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '',
        $_SERVER['REMOTE_ADDR'] ?? '',
    );
    if (isset($_SESSION['renew'])) {
        unset($_SESSION['renew']);
        session_regenerate_id(true);
    }
    header('X-CSRF-Token: ' . $app->csrfToken());
    echo json_encode($result, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
} catch (ApiException $e) {
    http_response_code($e->getCode());
    if (isset($app)) {
        header('X-CSRF-Token: ' . $app->csrfToken());
    }
    echo json_encode(['error' => $e->getMessage()], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    error_log((string) $e);
    http_response_code(500);
    echo json_encode(['error' => 'Something went wrong on our side. Try again.']);
}
