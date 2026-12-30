<?php

declare(strict_types=1);

namespace OutsideThePitch;

use RuntimeException;

/** An error whose message is safe to show to the visitor. The code is the HTTP status. */
final class ApiException extends RuntimeException
{
    public function __construct(string $message, int $status = 422)
    {
        parent::__construct($message, $status);
    }
}
