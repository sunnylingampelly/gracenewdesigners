<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Emergency access: `php artisan user:reset-2fa owner@example.com` — the user sets up their
// authenticator again at the next login. Use when someone (e.g. the only admin) lost their phone.
Artisan::command('user:reset-2fa {email}', function (string $email) {
    $user = \App\Models\User::where('email', $email)->first();
    if (! $user) {
        $this->error("No user with email {$email}.");
        return 1;
    }
    $user->forceFill([
        'two_factor_secret'         => null,
        'two_factor_recovery_codes' => null,
        'two_factor_confirmed_at'   => null,
        'two_factor_last_used_step' => null,
    ])->save();
    $user->tokens()->delete();
    \App\Models\AuditEvent::log('user', '2fa_reset', $user, ['reason' => 'artisan user:reset-2fa'], $user);
    $this->info("Two-factor authentication reset for {$email}. They will set it up again at their next login.");
    return 0;
})->purpose('Reset a staff member\'s authenticator-app two-factor login');
