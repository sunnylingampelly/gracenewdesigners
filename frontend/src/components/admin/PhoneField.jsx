import { ChevronDown, Loader2, CheckCircle2, Phone } from 'lucide-react';
import { COUNTRIES, countryByIso, cleanNumber, maxLength, phoneError, formatNational, splitInternational } from '../../lib/phone';

/* ── Mobile number with country code ─────────────────────────── */
export default function PhoneField({ country, number, onCountry, onNumber, status, autoFocus, touched, id }) {
  const err = number ? phoneError(country, number) : null;
  const tooShort = err && cleanNumber(number).length < Math.min(...country.len);
  const showErr = err && (!tooShort || touched);

  function onPaste(e) {
    const split = splitInternational(e.clipboardData.getData('text'));
    if (split) {
      e.preventDefault();
      onCountry(split.country);
      onNumber(split.number.slice(0, maxLength(split.country)));
    }
  }

  return (
    <div>
      <div className={`flex rounded-md border bg-white transition-colors focus-within:ring-2 ${showErr ? 'border-red-300 focus-within:ring-red-100' : 'border-hair focus-within:border-gold focus-within:ring-gold/20'}`}>
        <div className="relative shrink-0 border-r border-hair">
          <select
            aria-label="Country code"
            className="h-full appearance-none bg-transparent pl-3 pr-7 text-sm text-ink focus:outline-none"
            value={country.iso}
            onChange={e => { const c = countryByIso(e.target.value); onCountry(c); onNumber(cleanNumber(number).slice(0, maxLength(c))); }}>
            {COUNTRIES.map(c => <option key={c.iso} value={c.iso}>{c.iso} {c.code}</option>)}
          </select>
          <ChevronDown size={13} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-gray-400" />
        </div>
        <input
          className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-sm tracking-wide text-ink placeholder:text-gray-400 focus:outline-none"
          value={formatNational(country, number)}
          onChange={e => onNumber(cleanNumber(e.target.value).slice(0, maxLength(country)))}
          onPaste={onPaste}
          placeholder={country.example}
          id={id} inputMode="tel" autoComplete="off" autoFocus={autoFocus}
          aria-invalid={!!showErr} />
        <span className="flex w-9 items-center justify-center text-gray-400">
          {status === 'loading' ? <Loader2 size={15} className="animate-spin" />
            : status === 'found' ? <CheckCircle2 size={16} className="text-green-600" />
            : <Phone size={14} />}
        </span>
      </div>
      {showErr
        ? <p className="mt-1 text-xs text-red-600">{err}</p>
        : <p className="mt-1 text-xs text-gray-400">{country.name} · {country.len.join(' or ')} digits</p>}
    </div>
  );
}
