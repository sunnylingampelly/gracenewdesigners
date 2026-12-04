import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Check, Download, Loader2, ShieldCheck, Smartphone, KeyRound } from 'lucide-react';

export const apiError = (err, fallback = 'Something went wrong — please try again.') => {
  const errors = err?.response?.data?.errors;
  if (errors) return Object.values(errors).flat()[0];
  if (err?.response?.status === 429) return 'Too many attempts. Please wait a minute and try again.';
  return err?.response?.data?.message ?? fallback;
};

/** Six-digit code box: numbers only, paste-friendly, SMS/OTP autofill aware, submits when full. */
export function CodeInput({ value, onChange, onComplete, disabled, autoFocus = true }) {
  const ref = useRef(null);
  useEffect(() => { if (autoFocus) ref.current?.focus(); }, [autoFocus]);
  return (
    <input
      ref={ref}
      type="text"
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="[0-9]*"
      maxLength={6}
      disabled={disabled}
      aria-label="6-digit code"
      placeholder="000000"
      className="input h-14 text-center font-mono text-2xl tracking-[0.5em] placeholder:text-stone/30"
      value={value}
      onChange={e => {
        const v = e.target.value.replace(/\D/g, '').slice(0, 6);
        onChange(v);
        if (v.length === 6) onComplete?.(v);
      }}
    />
  );
}

function CopyButton({ text, label = 'Copy' }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button"
      onClick={async () => { try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1800); } catch { /* clipboard blocked */ } }}
      className="inline-flex items-center gap-1.5 text-xs text-peacock hover:underline">
      {done ? <><Check size={13} /> Copied</> : <><Copy size={13} /> {label}</>}
    </button>
  );
}

/** First login: scan the QR code, then confirm with a code from the app. */
export function TwoFactorSetup({ setup, onSubmit, onBack }) {
  const [qr, setQr] = useState(null);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Generated in the browser — the secret is never sent to a third-party QR service.
    QRCode.toDataURL(setup.otpauth_url, { width: 220, margin: 1, color: { dark: '#0f1724', light: '#ffffff' } })
      .then(setQr).catch(() => setQr(null));
  }, [setup.otpauth_url]);

  const submit = async (value = code) => {
    if (value.length !== 6 || busy) return;
    setError(''); setBusy(true);
    try { await onSubmit(value); }
    catch (err) { setError(apiError(err)); setCode(''); }
    finally { setBusy(false); }
  };

  const groupedKey = setup.secret.match(/.{1,4}/g).join(' ');

  return (
    <div className="space-y-6">
      <div className="text-center">
        <ShieldCheck className="mx-auto mb-3 text-gold" size={30} strokeWidth={1.4} />
        <h2 className="display text-3xl text-ink">Secure your account</h2>
        <p className="text-sm text-stone mt-2">Staff sign-in now needs a code from an authenticator app. This takes a minute, once.</p>
      </div>

      <ol className="space-y-5 text-sm text-ink">
        <li className="flex gap-3">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ink text-[0.7rem] font-semibold text-ivory">1</span>
          <p className="flex-1"><Smartphone size={14} className="inline -mt-0.5 mr-1 text-stone" />
            Install <b>Google Authenticator</b>, <b>Microsoft Authenticator</b> or <b>Authy</b> on your phone.</p>
        </li>
        <li className="flex gap-3">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ink text-[0.7rem] font-semibold text-ivory">2</span>
          <div className="flex-1 space-y-3">
            <p>In the app tap <b>+</b> → <b>Scan a QR code</b>, and scan this:</p>
            <div className="flex justify-center">
              {qr
                ? <img src={qr} alt="QR code to add this account to your authenticator app" className="h-[220px] w-[220px] rounded-md border border-hair bg-white p-1" />
                : <div className="h-[220px] w-[220px] grid place-items-center rounded-md border border-hair bg-white"><Loader2 className="animate-spin text-stone" /></div>}
            </div>
            <details className="rounded-md border border-hair bg-white px-3 py-2">
              <summary className="cursor-pointer text-xs text-stone">Can’t scan? Enter a setup key instead</summary>
              <div className="mt-2 space-y-1">
                <p className="text-xs text-stone">Account: <span className="text-ink">{setup.account}</span> · Type: Time-based</p>
                <p className="font-mono text-sm break-all text-ink select-all">{groupedKey}</p>
                <CopyButton text={setup.secret} label="Copy key" />
              </div>
            </details>
          </div>
        </li>
        <li className="flex gap-3">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ink text-[0.7rem] font-semibold text-ivory">3</span>
          <div className="flex-1 space-y-3">
            <p>Enter the 6-digit code the app now shows for <b>Grace New Designers</b>:</p>
            <CodeInput value={code} onChange={setCode} onComplete={submit} disabled={busy} autoFocus={false} />
          </div>
        </li>
      </ol>

      {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-md">{error}</div>}

      <button type="button" onClick={() => submit()} disabled={busy || code.length !== 6} className="btn-primary w-full h-12">
        {busy ? <><Loader2 size={15} className="animate-spin" /> Checking…</> : 'Turn on & sign in'}
      </button>
      <button type="button" onClick={onBack} className="block mx-auto link-lux text-stone hover:text-ink">← Use a different account</button>
    </div>
  );
}

/** Every login after setup: 6-digit code, or a recovery code if the phone is unavailable. */
export function TwoFactorVerify({ onSubmit, onBack }) {
  const [useRecovery, setUseRecovery] = useState(false);
  const [code, setCode] = useState('');
  const [recovery, setRecovery] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (value) => {
    if (busy) return;
    const payload = useRecovery ? { recovery_code: recovery.trim() } : { code: value ?? code };
    if (useRecovery ? !payload.recovery_code : payload.code.length !== 6) return;
    setError(''); setBusy(true);
    try { await onSubmit(payload); }
    catch (err) { setError(apiError(err)); setCode(''); }
    finally { setBusy(false); }
  };

  return (
    <form onSubmit={e => { e.preventDefault(); submit(); }} className="space-y-5">
      <div className="text-center">
        <ShieldCheck className="mx-auto mb-3 text-gold" size={30} strokeWidth={1.4} />
        <h2 className="display text-3xl text-ink">Two-step verification</h2>
        <p className="text-sm text-stone mt-2">
          {useRecovery
            ? 'Enter one of the recovery codes you saved when you set up the app. Each code works once.'
            : 'Open your authenticator app and enter the 6-digit code for Grace New Designers.'}
        </p>
      </div>

      {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-md">{error}</div>}

      {useRecovery ? (
        <input autoFocus className="input h-12 text-center font-mono tracking-widest" placeholder="xxxxx-xxxxx"
          autoComplete="off" value={recovery} onChange={e => setRecovery(e.target.value)} disabled={busy} />
      ) : (
        <CodeInput value={code} onChange={setCode} onComplete={submit} disabled={busy} />
      )}

      <button type="submit" disabled={busy} className="btn-primary w-full h-12">
        {busy ? <><Loader2 size={15} className="animate-spin" /> Verifying…</> : 'Verify & sign in'}
      </button>

      <div className="flex items-center justify-between text-xs">
        <button type="button" onClick={onBack} className="text-stone hover:text-ink">← Back</button>
        <button type="button" onClick={() => { setUseRecovery(v => !v); setError(''); }} className="inline-flex items-center gap-1 text-peacock hover:underline">
          <KeyRound size={12} /> {useRecovery ? 'Use authenticator code' : 'Lost your phone? Use a recovery code'}
        </button>
      </div>
    </form>
  );
}

/** Recovery codes, shown once: copy / download, and must be acknowledged before continuing. */
export function RecoveryCodes({ codes, onDone, doneLabel = 'Continue to dashboard' }) {
  const [saved, setSaved] = useState(false);
  const text = `Grace New Designers — staff login recovery codes\nEach code can be used once if you can't use your authenticator app.\n\n${codes.join('\n')}\n`;
  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'gnd-recovery-codes.txt' });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="text-center">
        <KeyRound className="mx-auto mb-3 text-gold" size={30} strokeWidth={1.4} />
        <h2 className="display text-3xl text-ink">Save your recovery codes</h2>
        <p className="text-sm text-stone mt-2">If you lose your phone, each code lets you sign in once. They won’t be shown again — keep them somewhere safe (not on the same phone).</p>
      </div>
      <ul className="grid grid-cols-2 gap-2 rounded-md border border-hair bg-white p-4 font-mono text-sm text-ink">
        {codes.map(c => <li key={c} className="text-center select-all">{c}</li>)}
      </ul>
      <div className="flex justify-center gap-6">
        <CopyButton text={codes.join('\n')} label="Copy all" />
        <button type="button" onClick={download} className="inline-flex items-center gap-1.5 text-xs text-peacock hover:underline">
          <Download size={13} /> Download .txt
        </button>
      </div>
      <label className="flex items-start gap-2 text-sm text-ink">
        <input type="checkbox" className="mt-1" checked={saved} onChange={e => setSaved(e.target.checked)} />
        I have saved these recovery codes.
      </label>
      <button type="button" disabled={!saved} onClick={onDone} className="btn-primary w-full h-12">{doneLabel}</button>
    </div>
  );
}
