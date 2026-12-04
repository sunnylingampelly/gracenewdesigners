import { useState } from 'react';
import { ShieldCheck, KeyRound, Loader2, AlertTriangle } from 'lucide-react';
import { authApi } from '../../api/client';
import { useAuthStore } from '../../store/authStore';
import { CodeInput, RecoveryCodes, apiError } from '../../components/admin/TwoFactor';

/** Every staff member's own sign-in security: authenticator status and recovery codes. */
export default function Security() {
  const { user, init } = useAuthStore();
  const tf = user?.two_factor ?? {};
  const [regenerating, setRegenerating] = useState(false);
  const [code, setCode] = useState('');
  const [codes, setCodes] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const regenerate = async (value = code) => {
    if (value.length !== 6 || busy) return;
    setBusy(true); setError('');
    try {
      const { data } = await authApi.regenerateRecoveryCodes(value);
      setCodes(data.recovery_codes);
      setRegenerating(false);
      setCode('');
    } catch (err) { setError(apiError(err)); setCode(''); }
    finally { setBusy(false); }
  };

  return (
    <div className="p-4 md:p-6 max-w-xl space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-ink">Sign-in security</h1>
        <p className="text-xs text-stone mt-0.5">Your staff login is protected with a code from an authenticator app.</p>
      </div>

      <div className="bg-white border border-hair rounded-xl p-5 space-y-4">
        <div className="flex items-start gap-3">
          <ShieldCheck size={22} className={tf.enabled ? 'text-green-700' : 'text-stone'} />
          <div>
            <p className="text-sm font-medium text-ink">Authenticator app {tf.enabled ? 'is on' : 'is not set up'}</p>
            <p className="text-xs text-stone mt-0.5">
              {tf.enabled
                ? 'Each sign-in asks for the 6-digit code from your app. Got a new phone? Ask an admin to reset your authenticator in Users & Access, then set it up again at your next sign-in.'
                : 'You will be asked to set it up the next time you sign in.'}
            </p>
          </div>
        </div>

        {tf.enabled && (
          <div className="border-t border-hair pt-4 space-y-3">
            <div className="flex items-start gap-3">
              <KeyRound size={20} className={tf.recovery_codes_left <= 2 ? 'text-amber-600' : 'text-stone'} />
              <div className="flex-1">
                <p className="text-sm font-medium text-ink">Recovery codes: {tf.recovery_codes_left} left</p>
                <p className="text-xs text-stone mt-0.5">Use one to sign in if your phone isn’t with you. Making new codes cancels the old ones.</p>
                {tf.recovery_codes_left <= 2 && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-amber-700"><AlertTriangle size={13} /> Running low — make new codes.</p>
                )}
              </div>
            </div>

            {!regenerating && !codes && (
              <button type="button" onClick={() => setRegenerating(true)} className="btn-primary h-10 px-4 text-sm">Make new recovery codes</button>
            )}

            {regenerating && (
              <div className="space-y-3 rounded-lg border border-hair bg-ivory p-4">
                <p className="text-sm text-ink">Enter the current 6-digit code from your authenticator app to confirm:</p>
                <CodeInput value={code} onChange={setCode} onComplete={regenerate} disabled={busy} />
                {error && <p className="text-sm text-red-700">{error}</p>}
                <div className="flex gap-2">
                  <button type="button" onClick={() => regenerate()} disabled={busy || code.length !== 6} className="btn-primary h-10 px-4 text-sm">
                    {busy ? <Loader2 size={14} className="animate-spin" /> : 'Confirm'}
                  </button>
                  <button type="button" onClick={() => { setRegenerating(false); setError(''); setCode(''); }} className="h-10 px-4 text-sm border border-hair rounded-lg text-stone">Cancel</button>
                </div>
              </div>
            )}

            {codes && (
              <div className="rounded-lg border border-hair bg-ivory p-4">
                <RecoveryCodes codes={codes} doneLabel="Done" onDone={() => { setCodes(null); init(); }} />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
