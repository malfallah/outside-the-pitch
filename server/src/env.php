<?php

declare(strict_types=1);

// Reads server/.env when it exists. Real environment variables win.
$file = __DIR__ . '/../.env';
if (is_file($file)) {
    foreach (parse_ini_file($file, false, INI_SCANNER_RAW) ?: [] as $key => $value) {
        if (getenv($key) === false) {
            putenv("{$key}={$value}");
        }
    }
}
