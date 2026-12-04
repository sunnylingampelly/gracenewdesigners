<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditEvent;
use App\Models\User;
use App\Services\TwoFactor;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function __construct(private TwoFactor $twoFactor) {}

    /**
     * Step 1 — email + password. With 2FA on, this never returns an API token: it returns a
     * challenge for the code step (or for first-time authenticator setup).
     */
    public function login(Request $request)
    {
        $request->validate([
            'email'    => 'required|email',
            'password' => 'required|string',
        ]);

        $user = User::with('role')->where('email', $request->email)->first();

        if (!$user || !Hash::check($request->password, $user->password)) {
            throw ValidationException::withMessages(['email' => 'Invalid credentials.']);
        }

        if (!$user->is_active) {
            throw ValidationException::withMessages(['email' => 'Your account has been deactivated.']);
        }

        if (! TwoFactor::enabled()) {
            return $this->issueToken($user);
        }

        if ($user->hasTwoFactorEnabled()) {
            return response()->json([
                'two_factor' => 'verify',
                'challenge'  => $this->twoFactor->makeChallenge($user, 'verify'),
            ]);
        }

        $secret = $this->twoFactor->generateSecret();
        return response()->json([
            'two_factor'  => 'setup',
            'challenge'   => $this->twoFactor->makeChallenge($user, 'setup', $secret),
            'secret'      => $secret,
            'otpauth_url' => $this->twoFactor->otpauthUrl($user, $secret),
            'account'     => $user->email,
        ]);
    }

    /** Step 2 — 6-digit code from the authenticator app, or a one-time recovery code. */
    public function verifyTwoFactor(Request $request)
    {
        $request->validate([
            'challenge'     => 'required|string',
            'code'          => 'nullable|string|max:10',
            'recovery_code' => 'nullable|string|max:20',
        ]);

        $data = $this->twoFactor->readChallenge($request->challenge, 'verify');
        if (! $data) $this->expired();
        $user = $data['user'];

        $this->throttle($user, function () use ($request, $user) {
            if ($request->filled('recovery_code')) {
                if (! $this->twoFactor->consumeRecoveryCode($user, $request->recovery_code)) return false;
                AuditEvent::log('user', '2fa_recovery_code_used', $user, null, $user);
                return true;
            }
            $step = $this->twoFactor->verifyCode($user->two_factor_secret, (string) $request->code, $user->two_factor_last_used_step);
            if ($step === null) return false;
            $user->forceFill(['two_factor_last_used_step' => $step])->save();
            return true;
        });

        $payload = $this->issueToken($user)->getData(true);
        if ($request->filled('recovery_code')) {
            $payload['recovery_codes_left'] = count($user->two_factor_recovery_codes ?? []);
        }
        return response()->json($payload);
    }

    /** First-time setup — confirm the app works, save the secret, hand out recovery codes once. */
    public function setupTwoFactor(Request $request)
    {
        $request->validate([
            'challenge' => 'required|string',
            'code'      => 'required|string|max:10',
        ]);

        $data = $this->twoFactor->readChallenge($request->challenge, 'setup');
        // A setup challenge is single-use: once 2FA is on it can never replace the secret.
        if (! $data || ! $data['secret'] || $data['user']->hasTwoFactorEnabled()) $this->expired();
        $user = $data['user'];
        $secret = $data['secret'];

        $step = null;
        $this->throttle($user, function () use ($request, $secret, &$step) {
            $step = $this->twoFactor->verifyCode($secret, (string) $request->code);
            return $step !== null;
        });

        $codes = $this->twoFactor->generateRecoveryCodes();
        $user->forceFill([
            'two_factor_secret'         => $secret,
            'two_factor_recovery_codes' => $codes,
            'two_factor_confirmed_at'   => now(),
            'two_factor_last_used_step' => $step,
        ])->save();
        AuditEvent::log('user', '2fa_enabled', $user, null, $user);

        $payload = $this->issueToken($user)->getData(true);
        $payload['recovery_codes'] = $codes;
        return response()->json($payload);
    }

    /** Signed-in user: replace their recovery codes (old ones stop working). Needs a current code. */
    public function regenerateRecoveryCodes(Request $request)
    {
        $request->validate(['code' => 'required|string|max:10']);
        $user = $request->user();
        if (! $user->hasTwoFactorEnabled()) {
            return response()->json(['message' => 'Two-factor authentication is not set up.'], 422);
        }

        $this->throttle($user, function () use ($request, $user) {
            $step = $this->twoFactor->verifyCode($user->two_factor_secret, (string) $request->code, $user->two_factor_last_used_step);
            if ($step === null) return false;
            $user->forceFill(['two_factor_last_used_step' => $step])->save();
            return true;
        });

        $codes = $this->twoFactor->generateRecoveryCodes();
        $user->forceFill(['two_factor_recovery_codes' => $codes])->save();
        AuditEvent::log('user', '2fa_recovery_codes_regenerated', $user);

        return response()->json(['recovery_codes' => $codes]);
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();
        AuditEvent::log('user', 'logout', $request->user());
        return response()->json(['message' => 'Logged out.']);
    }

    public function me(Request $request)
    {
        return response()->json($this->userResource($request->user()->load('role')));
    }

    private function issueToken(User $user)
    {
        $user->forceFill(['last_login_at' => now()])->save();
        $token = $user->createToken('api')->plainTextToken;

        AuditEvent::log('user', 'login', $user, null, $user);

        return response()->json([
            'token' => $token,
            'user'  => $this->userResource($user),
        ]);
    }

    /** 5 wrong codes per user locks the code step for 5 minutes (stops guessing the 6 digits). */
    private function throttle(User $user, callable $check): void
    {
        $key = 'two-factor:' . $user->id;
        if (RateLimiter::tooManyAttempts($key, 5)) {
            $minutes = (int) ceil(RateLimiter::availableIn($key) / 60);
            throw ValidationException::withMessages([
                'code' => "Too many wrong codes. Try again in {$minutes} minute" . ($minutes === 1 ? '' : 's') . '.',
            ]);
        }
        if (! $check()) {
            RateLimiter::hit($key, 300);
            throw ValidationException::withMessages(['code' => 'That code is not correct. Check your authenticator app and try again.']);
        }
        RateLimiter::clear($key);
    }

    private function expired(): never
    {
        throw ValidationException::withMessages(['challenge' => 'Your sign-in has expired. Please enter your email and password again.']);
    }

    private function userResource(User $user): array
    {
        return [
            'id'          => $user->id,
            'name'        => $user->name,
            'email'       => $user->email,
            'phone'       => $user->phone,
            'role'        => $user->role?->name,
            'role_label'  => $user->role?->display_name,
            'permissions' => $user->role?->permissions ?? [],
            'two_factor'  => [
                'enabled'             => $user->hasTwoFactorEnabled(),
                'recovery_codes_left' => count($user->two_factor_recovery_codes ?? []),
            ],
        ];
    }
}
