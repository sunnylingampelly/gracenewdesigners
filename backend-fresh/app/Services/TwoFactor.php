<?php
namespace App\Services;

use App\Models\User;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Str;
use PragmaRX\Google2FA\Google2FA;

/**
 * Authenticator-app (TOTP) two-factor authentication.
 *
 * Login is two steps: the password step returns a short-lived encrypted "challenge" instead of an
 * API token, and the token is only issued once a valid 6-digit code (or a recovery code) is sent
 * back with that challenge. A user without 2FA gets a setup challenge carrying a fresh secret,
 * which is saved only after they prove their app produces matching codes.
 */
class TwoFactor
{
    public const CHALLENGE_MINUTES = 10;
    public const RECOVERY_CODES = 8;

    public function __construct(private Google2FA $google2fa = new Google2FA()) {}

    public static function enabled(): bool
    {
        return (bool) config('auth.two_factor.enabled', true);
    }

    public function generateSecret(): string
    {
        return $this->google2fa->generateSecretKey(32);
    }

    public function otpauthUrl(User $user, string $secret): string
    {
        return $this->google2fa->getQRCodeUrl(config('auth.two_factor.issuer'), $user->email, $secret);
    }

    /**
     * Checks a 6-digit code, allowing one 30-second step of clock drift, and refuses a code whose
     * time step was already used (so an intercepted code cannot be replayed).
     * Returns the matched time step, or null.
     */
    public function verifyCode(string $secret, string $code, ?int $lastUsedStep = null): ?int
    {
        $code = preg_replace('/\D/', '', $code);
        if (strlen($code) !== 6) return null;
        // With a previous step given, verifyKeyNewer returns the matched step (int) or false;
        // with null it would return a bare bool, so always pass a number.
        $step = $this->google2fa->verifyKeyNewer($secret, $code, $lastUsedStep ?? 0, 1);
        return is_int($step) ? $step : null;
    }

    /** @return string[] plain codes like "a1b2c-d3e4f" */
    public function generateRecoveryCodes(): array
    {
        return collect(range(1, self::RECOVERY_CODES))
            ->map(fn () => Str::lower(Str::random(5) . '-' . Str::random(5)))
            ->all();
    }

    /** Uses up a recovery code; returns false when it does not match any unused code. */
    public function consumeRecoveryCode(User $user, string $code): bool
    {
        $code = Str::lower(trim($code));
        $codes = $user->two_factor_recovery_codes ?? [];
        foreach ($codes as $i => $stored) {
            if (hash_equals($stored, $code)) {
                unset($codes[$i]);
                $user->forceFill(['two_factor_recovery_codes' => array_values($codes)])->save();
                return true;
            }
        }
        return false;
    }

    /** Encrypted, expiring token that proves the password step passed. */
    public function makeChallenge(User $user, string $purpose, ?string $secret = null): string
    {
        return Crypt::encryptString(json_encode([
            'uid'     => $user->id,
            'purpose' => $purpose,          // 'verify' | 'setup'
            'secret'  => $secret,           // only for setup
            'pw'      => substr(hash('sha256', $user->password), 0, 16), // invalidated by a password change
            'exp'     => now()->addMinutes(self::CHALLENGE_MINUTES)->timestamp,
        ]));
    }

    /** @return array{user: User, secret: ?string}|null */
    public function readChallenge(string $challenge, string $purpose): ?array
    {
        try {
            $data = json_decode(Crypt::decryptString($challenge), true);
        } catch (DecryptException) {
            return null;
        }
        if (! is_array($data) || ($data['purpose'] ?? null) !== $purpose || ($data['exp'] ?? 0) < now()->timestamp) {
            return null;
        }
        $user = User::with('role')->find($data['uid'] ?? 0);
        if (! $user || ! $user->is_active) return null;
        if (! hash_equals(substr(hash('sha256', $user->password), 0, 16), (string) ($data['pw'] ?? ''))) return null;

        return ['user' => $user, 'secret' => $data['secret'] ?? null];
    }
}
