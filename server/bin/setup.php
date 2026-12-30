<?php

declare(strict_types=1);

/**
 * Creates the tables, loads the products and, if ADMIN_EMAIL and ADMIN_PASSWORD
 * are set, the first admin. Safe to run again.
 */

use OutsideThePitch\Accounts;
use OutsideThePitch\ApiException;
use OutsideThePitch\ClubData;
use OutsideThePitch\Database;
use OutsideThePitch\Input;

require __DIR__ . '/../vendor/autoload.php';

$db = Database::fromEnvironment();
$db->runScript((string) file_get_contents(__DIR__ . '/../database/schema.sql'));

// The multi-statement exec above holds the connection, so continue on a new one
$db = Database::fromEnvironment();
$data = new ClubData(__DIR__ . '/../../data');
foreach ($data->load('products') as $i => $p) {
    $db->run(
        'INSERT IGNORE INTO products (id, position, name, blurb, price, was_price, stock) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [$p['id'], $i, $p['name'], $p['blurb'], $p['price'], $p['wasPrice'], $p['stock']],
    );
}
echo "Tables and products are ready.\n";

if (getenv('ADMIN_EMAIL') && getenv('ADMIN_PASSWORD')) {
    try {
        (new Accounts($db, static fn () => null))->register(new Input([
            'firstName' => 'Club',
            'lastName' => 'Admin',
            'email' => getenv('ADMIN_EMAIL'),
            'password' => getenv('ADMIN_PASSWORD'),
        ]), 'admin');
        echo "Admin account created.\n";
    } catch (ApiException $e) {
        echo "Admin account: {$e->getMessage()}\n";
    }
}
