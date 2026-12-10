import { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { salesApi, customersApi, productsApi } from '../../api/client';
import {
  Plus, Trash2, ChevronDown, User, CreditCard, Banknote, Smartphone, CheckSquare, Check, X,
  Loader2, Mail, Phone, Search, UserPlus, AlertCircle, CheckCircle2, Receipt, MailWarning, MailCheck,
} from 'lucide-react';
import PhoneField from '../../components/admin/PhoneField';
import {
  DEFAULT_COUNTRY, countryByIso, cleanNumber, maxLength, phoneError, isValidPhone,
  toE164, formatNational, splitInternational, isValidEmail,
} from '../../lib/phone';

function getISTDate() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}
function getISTDisplay() {
  return new Date().toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' });
}

const fmt = n => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

const PAYMENT_MODES = [
  { key: 'cash',   label: 'Cash',   icon: Banknote },
  { key: 'card',   label: 'Card',   icon: CreditCard },
  { key: 'upi',    label: 'UPI',    icon: Smartphone },
  { key: 'cheque', label: 'Cheque', icon: CheckSquare },
];

function apiError(err, fallback) {
  const d = err?.response?.data;
  if (err?.response?.status === 404 && /route/i.test(d?.message ?? ''))
    return 'The server is running an older version. Deploy the latest update and try again.';
  const first = d?.errors && Object.values(d.errors).flat()[0];
  if (first) return first;
  if (d?.message && err.response.status < 500) return d.message;
  if (!err?.response) return 'Could not reach the server. Check your connection and try again.';
  return fallback;
}

// Waits until typing pauses before looking a number up.
function useDebounced(value, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

/* ── Modal shell ──────────────────────────────────────────────── */
function Modal({ children, onClose, labelledBy }) {
  useEffect(() => {
    if (!onClose) return;
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return createPortal(
    <div className="admin fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby={labelledBy}
      onMouseDown={e => { if (e.target === e.currentTarget && onClose) onClose(); }}>
      <div className="max-h-[92vh] w-full overflow-auto rounded-t-2xl bg-white shadow-2xl sm:max-w-md sm:rounded-2xl">{children}</div>
    </div>,
    document.body
  );
}

export default function NewSale() {
  const navigate = useNavigate();
  const qc = useQueryClient();

  // ── Customer ──────────────────────────────────────────────
  const [customerMode, setCustomerMode] = useState('existing'); // existing | new
  const [country,      setCountry]      = useState(DEFAULT_COUNTRY);
  const [phone,        setPhone]        = useState('');
  const [custName,     setCustName]     = useState('');
  const [email,        setEmail]        = useState('');
  const [emailTouched, setEmailTouched] = useState(false);   // user typed their own email
  const [sendEmail,    setSendEmail]    = useState(true);
  const [triedSubmit,  setTriedSubmit]  = useState(false);

  const [billDate] = useState(getISTDate()); // auto IST, not editable

  // ── Items ─────────────────────────────────────────────────
  const [items,        setItems]        = useState([]);
  const [selectedProd, setSelectedProd] = useState('');
  const [selectedVar,  setSelectedVar]  = useState('');

  // ── Payment ───────────────────────────────────────────────
  const [payMode,    setPayMode]    = useState('cash');
  const [payStatus,  setPayStatus]  = useState('full');   // full | part | later
  const [partAmount, setPartAmount] = useState('');
  const [cashGiven,  setCashGiven]  = useState('');       // optional, to work out change
  const [payRef,     setPayRef]     = useState('');

  // ── Overall bill discount (applied after item discounts) ──
  const [discType,   setDiscType]   = useState('amount'); // amount | percent
  const [discValue,  setDiscValue]  = useState('');
  const [discReason, setDiscReason] = useState('');

  const [error,       setError]       = useState('');
  const [confirming,  setConfirming]  = useState(false);
  const [discarding,  setDiscarding]  = useState(false);
  const [saved,       setSaved]       = useState(null);   // { id, bill_number, total, email:{status,to} }
  const errorRef = useRef(null);

  // ── Customer lookup by mobile number ──────────────────────
  const phoneOk = isValidPhone(country, phone);
  const lookupKey = useDebounced(phoneOk ? toE164(country, phone) : '');
  const lookup = useQuery({
    queryKey: ['customer-lookup', lookupKey],
    queryFn:  () => customersApi.lookup({ country_code: country.code, number: cleanNumber(phone) }).then(r => r.data),
    enabled:  !!lookupKey && lookupKey === (phoneOk ? toE164(country, phone) : ''),
    staleTime: 30_000,
    retry: 1,
  });
  const lookupPending = phoneOk && (lookupKey !== toE164(country, phone) || lookup.isFetching);
  const found = phoneOk && !lookupPending ? lookup.data?.customer ?? null : null;
  const notFound = phoneOk && !lookupPending && lookup.isSuccess && !lookup.data?.customer;

  // Fill the email from the customer's record unless the user typed one.
  useEffect(() => {
    if (emailTouched) return;
    setEmail(customerMode === 'existing' ? (found?.email ?? '') : '');
  }, [found?.id, found?.email, customerMode, emailTouched]);

  const { data: allProducts = [] } = useQuery({
    queryKey: ['products-for-sale'],
    queryFn:  () => productsApi.list({ status: 'published', per_page: 200 }).then(r => r.data.data ?? r.data),
  });

  const selectedProduct = useMemo(() => allProducts.find(p => String(p.id) === String(selectedProd)), [allProducts, selectedProd]);
  const availableVariants = useMemo(() => selectedProduct?.variants ?? [], [selectedProduct]);

  // ── Derived totals ────────────────────────────────────────
  const calcLine = it => {
    const base = Number(it.quantity) * Number(it.unit_price || 0);
    return base - base * (Number(it.discount_percent || 0) / 100);
  };
  const round2   = n => Math.round(n * 100) / 100;
  const gross    = items.reduce((s, it) => s + Number(it.quantity) * Number(it.unit_price || 0), 0);   // before any discount
  const subtotal = items.reduce((s, it) => s + calcLine(it), 0);                                       // after item discounts
  const itemDisc = round2(gross - subtotal);
  const discNum  = Number(discValue || 0);
  const billDisc = round2(Math.min(subtotal, Math.max(0, discType === 'percent' ? subtotal * Math.min(discNum, 100) / 100 : discNum)));
  const totalDisc = round2(itemDisc + billDisc);
  const total    = round2(subtotal - billDisc);
  const paid     = payStatus === 'full' ? total : payStatus === 'part' ? round2(Number(partAmount || 0)) : 0;
  const balance  = round2(total - paid);
  const change   = payStatus === 'full' && payMode === 'cash' && Number(cashGiven) > total ? round2(Number(cashGiven) - total) : 0;
  const itemCount = items.reduce((s, it) => s + Number(it.quantity || 0), 0);

  const dirty = items.length > 0 || phone || custName || email || partAmount || discValue;

  // ── Item helpers ──────────────────────────────────────────
  function addItem() {
    const variant = availableVariants.find(v => String(v.id) === String(selectedVar));
    if (!variant || !selectedProduct) return;
    if (items.find(i => i.variant_id === variant.id)) {
      setItems(prev => prev.map(i => i.variant_id === variant.id ? { ...i, quantity: Number(i.quantity) + 1 } : i));
    } else {
      setItems(prev => [...prev, {
        variant_id: variant.id, sku: variant.sku, product_name: selectedProduct.name,
        size: variant.size, color: variant.color, quantity: 1,
        unit_price: variant.selling_price ?? 0, discount_percent: 0,
      }]);
    }
    setSelectedProd(''); setSelectedVar(''); setError('');
  }
  const updateItem = (idx, field, val) => setItems(prev => prev.map((it, i) => i === idx ? { ...it, [field]: val } : it));
  const removeItem = idx => setItems(prev => prev.filter((_, i) => i !== idx));

  function switchMode(mode) {
    setCustomerMode(mode);
    setError('');
  }

  // ── Validate → confirm → save ─────────────────────────────
  function validate() {
    if (customerMode === 'existing') {
      if (!phone) return 'Enter the customer\'s mobile number.';
      if (!phoneOk) return phoneError(country, phone);
      if (lookupPending) return 'Still looking up this number — one moment.';
      if (!found) return 'No customer has this mobile number. Add them as a new customer.';
    } else {
      if (!custName.trim()) return 'Customer name is required.';
      if (!phone) return 'Mobile number is required.';
      if (!phoneOk) return phoneError(country, phone);
    }
    if (email.trim() && !isValidEmail(email)) return 'Enter a valid email address, or leave it empty.';
    if (items.length === 0) return 'Add at least one product.';
    if (items.some(it => Number(it.unit_price) < 0 || Number(it.discount_percent) < 0 || Number(it.discount_percent) > 100))
      return 'Check the prices and discounts — discount must be between 0 and 100%.';
    if (discNum < 0) return 'Discount cannot be negative.';
    if (discType === 'percent' && discNum > 100) return 'Discount cannot be more than 100%.';
    if (discType === 'amount' && discNum > subtotal) return `Discount cannot be more than the bill amount (${fmt(subtotal)}).`;
    if (payStatus === 'part') {
      if (!(paid > 0)) return 'Enter the amount the customer paid now.';
      if (paid >= total) return 'That covers the whole bill — choose "Paid in full" instead.';
    }
    if (payStatus === 'full' && payMode === 'cash' && cashGiven !== '' && Number(cashGiven) < total)
      return `Cash given (${fmt(cashGiven)}) is less than the total (${fmt(total)}). Choose "Part payment" if the rest is due later.`;
    return null;
  }

  function handleSubmit(e) {
    e.preventDefault();
    setTriedSubmit(true);
    const msg = validate();
    if (msg) {
      setError(msg);
      requestAnimationFrame(() => errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
      return;
    }
    setError('');
    setConfirming(true);
  }

  const willEmail = sendEmail && isValidEmail(email);

  const createMutation = useMutation({
    mutationFn: () => salesApi.create({
      customer_id:    customerMode === 'existing' ? found.id : (found?.id ?? null),
      is_walk_in:     customerMode === 'new' && !found,
      walk_in_name:   customerMode === 'new' ? custName.trim() : null,
      walk_in_phone:  toE164(country, phone),
      customer_email: email.trim() || null,
      send_email:     willEmail,
      bill_date:      billDate,
      discount_amount: billDisc,
      discount_reason: billDisc > 0
        ? [discType === 'percent' ? `${discNum}% off` : null, discReason.trim() || null].filter(Boolean).join(' · ') || null
        : null,
      payment_mode:   payMode,
      amount_paid:    paid,
      payment_reference: payStatus !== 'later' && payRef.trim() ? payRef.trim() : null,
      items: items.map(it => ({
        variant_id:       it.variant_id,
        quantity:         Number(it.quantity),
        unit_price:       Number(it.unit_price),
        discount_percent: Number(it.discount_percent || 0),
        tax_rate:         0,
      })),
    }),
    onSuccess: res => {
      qc.invalidateQueries({ queryKey: ['sales'] });
      qc.invalidateQueries({ queryKey: ['customer-lookup'] });
      const d = res.data ?? {};
      setConfirming(false);
      setSaved({ id: d.id, bill_number: d.bill_number, total: d.total_amount, due: d.amount_due, email: d.email ?? { status: 'skipped' } });
    },
    onError: err => {
      setConfirming(false);
      setError(apiError(err, 'The bill could not be saved because of a server problem. Please try again.'));
      requestAnimationFrame(() => errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    },
  });

  const resendMutation = useMutation({
    mutationFn: addr => salesApi.email(saved.id, addr ? { email: addr } : {}),
    onSuccess: res => setSaved(s => ({ ...s, email: res.data.email })),
    onError: err => setSaved(s => ({ ...s, email: { ...(err.response?.data?.email ?? s.email), status: 'failed', message: apiError(err, 'Could not send the email.') } })),
  });

  function resetForm() {
    setSaved(null); setItems([]); setPhone(''); setCustName(''); setEmail(''); setEmailTouched(false);
    setSendEmail(true); setPayStatus('full'); setPartAmount(''); setCashGiven(''); setPayRef(''); setDiscValue(''); setDiscReason(''); setDiscType('amount'); setPayMode('cash'); setCustomerMode('existing');
    setTriedSubmit(false); setError(''); setCountry(DEFAULT_COUNTRY);
  }

  function handleCancel() {
    if (dirty) setDiscarding(true); else navigate('/admin/sales');
  }

  const customerLabel = customerMode === 'existing' ? found?.name : (found?.name ?? custName.trim());

  return (
    <div className="p-4 md:p-6 max-w-4xl">

      {/* ── Review before saving ── */}
      {confirming && (
        <Modal onClose={createMutation.isPending ? null : () => setConfirming(false)} labelledBy="confirm-title">
          <div className="p-6 space-y-5">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-700"><Receipt size={19} /></div>
              <div>
                <h2 id="confirm-title" className="text-lg font-semibold text-ink">Save this bill?</h2>
                <p className="text-sm text-gray-500">Check the details — the bill can't be edited after saving.</p>
              </div>
            </div>

            <dl className="divide-y divide-gray-100 rounded-lg border border-gray-100 text-sm">
              <Row label="Customer" value={<>{customerLabel}<span className="block text-xs text-gray-400">{country.code} {formatNational(country, phone)}</span></>} />
              <Row label="Items" value={`${itemCount} item${itemCount === 1 ? '' : 's'}`} />
              {totalDisc > 0 && <Row label="Items total" value={fmt(gross)} />}
              {itemDisc > 0 && <Row label="Item discounts" value={<span className="text-red-600">− {fmt(itemDisc)}</span>} />}
              {billDisc > 0 && <Row label={`Bill discount${discType === 'percent' ? ` (${discNum}%)` : ''}`} value={<span className="text-red-600">− {fmt(billDisc)}</span>} />}
              <Row label="Total" value={<span className="text-base font-semibold">{fmt(total)}</span>} />
              <Row label="Payment" value={
                payStatus === 'full' ? <span className="font-medium text-green-700">Paid in full · {PAYMENT_MODES.find(m => m.key === payMode)?.label}</span>
                : payStatus === 'part' ? <>{fmt(paid)} now · {PAYMENT_MODES.find(m => m.key === payMode)?.label}</>
                : <span className="font-medium text-amber-700">Pay later</span>} />
              {balance > 0 && <Row label="Balance due" value={<span className="font-semibold text-red-600">{fmt(balance)}</span>} />}
              {change > 0 && <Row label="Change to return" value={<span className="font-semibold text-green-700">{fmt(change)}</span>} />}
              <Row label="E-bill" value={willEmail ? <span className="break-all">{email.trim()}</span> : <span className="text-gray-400">Not emailed</span>} />
            </dl>

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" className="btn-secondary" disabled={createMutation.isPending} onClick={() => setConfirming(false)}>
                Go back
              </button>
              <button type="button" className="btn-primary" disabled={createMutation.isPending} onClick={() => createMutation.mutate()} autoFocus>
                {createMutation.isPending ? <><Loader2 size={15} className="animate-spin" /> Saving…</> : <><Check size={15} /> Confirm &amp; save</>}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* ── Discard changes? ── */}
      {discarding && (
        <Modal onClose={() => setDiscarding(false)} labelledBy="discard-title">
          <div className="p-6 space-y-5">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600"><AlertCircle size={19} /></div>
              <div>
                <h2 id="discard-title" className="text-lg font-semibold text-ink">Discard this bill?</h2>
                <p className="text-sm text-gray-500">The customer and products you've entered will be lost.</p>
              </div>
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" className="btn-secondary" onClick={() => setDiscarding(false)} autoFocus>Keep editing</button>
              <button type="button" className="btn bg-red-600 text-white hover:bg-red-700" onClick={() => navigate('/admin/sales')}>
                <Trash2 size={15} /> Discard
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* ── Saved ── */}
      {saved && (
        <Modal labelledBy="saved-title">
          <div className="p-7 space-y-5 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
              <Check className="h-8 w-8 text-green-600" strokeWidth={2.5} />
            </div>
            <div>
              <h2 id="saved-title" className="mb-1 text-xl font-semibold text-ink">Bill saved</h2>
              <p className="text-sm text-gray-500">
                Bill <span className="font-medium text-ink">{saved.bill_number}</span> for {fmt(saved.total)} has been added to the bill history.
                {Number(saved.due) > 0 && <> Balance due: <span className="font-medium text-red-600">{fmt(saved.due)}</span>.</>}
              </p>
            </div>

            <EmailStatus saved={saved} resend={resendMutation} />

            <div className="grid gap-2 sm:grid-cols-2">
              <button type="button" className="btn-secondary" onClick={resetForm}><Plus size={15} /> New bill</button>
              <button type="button" className="btn-primary" onClick={() => navigate(saved.id ? `/admin/sales/${saved.id}` : '/admin/sales')}>
                <Receipt size={15} /> View bill
              </button>
            </div>
            <Link to="/admin/sales" className="block text-xs text-gray-500 hover:text-ink">Back to all bills</Link>
          </div>
        </Modal>
      )}

      <div className="mb-6 flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">New Sales Bill</h1>
        <span className="text-xs text-gray-400">{getISTDisplay()} (IST)</span>
      </div>

      {error && (
        <div ref={errorRef} role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
          <AlertCircle size={16} className="mt-0.5 shrink-0" /> <span className="flex-1">{error}</span>
          <button type="button" onClick={() => setError('')} aria-label="Dismiss" className="text-red-400 hover:text-red-600"><X size={15} /></button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>

        {/* ── Customer ── */}
        <div className="card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-medium text-gray-700"><User size={15} /> Customer</h2>
            <div className="flex gap-1 rounded bg-gray-100 p-0.5 text-xs">
              {[['existing', 'Existing customer'], ['new', 'New / Walk-in']].map(([k, l]) => (
                <button key={k} type="button" onClick={() => switchMode(k)}
                  className={`rounded px-3 py-1.5 transition-colors ${customerMode === k ? 'bg-white font-medium text-gray-800 shadow' : 'text-gray-500'}`}>
                  {l}
                </button>
              ))}
            </div>
          </div>

          {customerMode === 'existing' ? (
            <div className="space-y-3">
              <div className="max-w-md">
                <label className="label">Mobile number *</label>
                <PhoneField country={country} number={phone} onCountry={setCountry} onNumber={setPhone}
                  status={lookupPending ? 'loading' : found ? 'found' : null} touched={triedSubmit} autoFocus />
              </div>

              {!phone && (
                <p className="flex items-center gap-2 text-xs text-gray-400"><Search size={13} /> Enter the mobile number to fetch the customer's details.</p>
              )}
              {found && <CustomerCard c={found} others={lookup.data?.other_matches} />}
              {notFound && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                  <span>No customer found with {country.code} {formatNational(country, phone)}.</span>
                  <button type="button" onClick={() => switchMode('new')} className="btn-secondary !py-1.5 text-xs">
                    <UserPlus size={14} /> Add as new customer
                  </button>
                </div>
              )}
              {lookup.isError && phoneOk && !lookupPending && (
                <p className="text-sm text-red-600">Couldn't look up this number. <button type="button" className="underline" onClick={() => lookup.refetch()}>Try again</button></p>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="label">Mobile number *</label>
                  <PhoneField country={country} number={phone} onCountry={setCountry} onNumber={setPhone}
                    status={lookupPending ? 'loading' : null} touched={triedSubmit} />
                </div>
                <div>
                  <label className="label" htmlFor="cust-name">Full name *</label>
                  <input id="cust-name" className={`input ${triedSubmit && !custName.trim() ? '!border-red-300' : ''}`}
                    value={custName} onChange={e => setCustName(e.target.value)} placeholder="Customer name" autoComplete="off" />
                </div>
              </div>
              {found && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
                  <span>This number already belongs to <b>{found.name}</b>.</span>
                  <button type="button" onClick={() => switchMode('existing')} className="btn-secondary !py-1.5 text-xs">Use existing customer</button>
                </div>
              )}
            </div>
          )}

          {/* E-bill */}
          <div className="border-t border-gray-100 pt-4">
            <div className="grid gap-3 md:grid-cols-2 md:items-start">
              <div>
                <label className="label" htmlFor="cust-email">Email for e-bill</label>
                <div className="relative">
                  <Mail size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input id="cust-email" type="email" inputMode="email" autoComplete="off"
                    className={`input pl-9 ${email && !isValidEmail(email) && (triedSubmit || emailTouched) ? '!border-red-300' : ''}`}
                    value={email} placeholder="customer@example.com"
                    onChange={e => { setEmail(e.target.value); setEmailTouched(true); }} />
                </div>
                {email && !isValidEmail(email) && (triedSubmit || emailTouched)
                  ? <p className="mt-1 text-xs text-red-600">Enter a valid email address.</p>
                  : <p className="mt-1 text-xs text-gray-400">{found?.email && email === found.email ? 'From the customer\'s profile.' : 'Optional — saved to the customer\'s profile.'}</p>}
              </div>
              <label className={`flex cursor-pointer items-center gap-2 text-sm md:mt-7 ${isValidEmail(email) ? 'text-gray-700' : 'text-gray-400'}`}>
                <input type="checkbox" className="h-4 w-4 rounded border-gray-300" checked={sendEmail && isValidEmail(email)}
                  disabled={!isValidEmail(email)} onChange={e => setSendEmail(e.target.checked)} />
                Email the bill to the customer after saving
              </label>
            </div>
          </div>
        </div>

        {/* ── Products ── */}
        <div className="card space-y-4">
          <h2 className="flex items-center gap-2 text-sm font-medium text-gray-700"><Plus size={15} /> Add Products</h2>

          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[200px] flex-1">
              <label className="label">Product</label>
              <div className="relative">
                <select className="input appearance-none pr-8" value={selectedProd}
                  onChange={e => { setSelectedProd(e.target.value); setSelectedVar(''); }}>
                  <option value="">— Select product —</option>
                  {allProducts.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <ChevronDown size={14} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-gray-400" />
              </div>
            </div>

            {selectedProduct && (
              <div className="min-w-[180px]">
                <label className="label">Variant / Size</label>
                <div className="relative">
                  <select className="input appearance-none pr-8" value={selectedVar} onChange={e => setSelectedVar(e.target.value)}>
                    <option value="">— Select variant —</option>
                    {availableVariants.map(v => (
                      <option key={v.id} value={v.id}>{[v.size, v.color].filter(Boolean).join(' / ') || 'Default'}</option>
                    ))}
                  </select>
                  <ChevronDown size={14} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-gray-400" />
                </div>
              </div>
            )}

            <button type="button" onClick={addItem} disabled={!selectedVar} className="btn-primary shrink-0">
              <Plus size={14} /> Add
            </button>
          </div>

          {items.length > 0 ? (
            <div className="-mx-5 overflow-x-auto px-5">
              <table className="w-full min-w-[600px] text-sm">
                <thead>
                  <tr className="border-b border-gray-100 text-left">
                    <th className="pb-2 text-xs font-medium text-gray-500">Product</th>
                    <th className="w-20 pb-2 text-center text-xs font-medium text-gray-500">Qty</th>
                    <th className="w-28 pb-2 text-right text-xs font-medium text-gray-500">Price (₹)</th>
                    <th className="w-20 pb-2 text-center text-xs font-medium text-gray-500">Disc %</th>
                    <th className="w-24 pb-2 text-right text-xs font-medium text-gray-500">Total</th>
                    <th className="w-8"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {items.map((it, idx) => (
                    <tr key={it.variant_id}>
                      <td className="py-2.5">
                        <p className="font-medium text-gray-900">{it.product_name}</p>
                        <p className="text-xs text-gray-400">{it.sku}{it.size ? ` · ${it.size}` : ''}{it.color ? ` · ${it.color}` : ''}</p>
                      </td>
                      <td className="py-2.5 text-center">
                        <input type="number" min={1} className="input w-16 py-1.5 text-center text-sm" value={it.quantity}
                          onChange={e => updateItem(idx, 'quantity', Math.max(1, Number(e.target.value) || 1))} />
                      </td>
                      <td className="py-2.5">
                        <input type="number" min={0} step="0.01" className="input w-full py-1.5 text-right text-sm" value={it.unit_price}
                          onChange={e => updateItem(idx, 'unit_price', e.target.value)} />
                      </td>
                      <td className="py-2.5 text-center">
                        <input type="number" min={0} max={100} className="input w-16 py-1.5 text-center text-sm" value={it.discount_percent}
                          onChange={e => updateItem(idx, 'discount_percent', e.target.value)} />
                      </td>
                      <td className="py-2.5 text-right font-medium">
                        {fmt(calcLine(it))}
                        {Number(it.discount_percent) > 0 && (
                          <span className="block text-[11px] font-normal text-red-500">
                            <s className="text-gray-400">{fmt(Number(it.quantity) * Number(it.unit_price || 0))}</s> − {fmt(Number(it.quantity) * Number(it.unit_price || 0) - calcLine(it))}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pl-2">
                        <button type="button" onClick={() => removeItem(idx)} aria-label={`Remove ${it.product_name}`}
                          className="text-red-300 transition-colors hover:text-red-500">
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="rounded border border-dashed border-gray-200 py-6 text-center text-sm text-gray-300">No products added yet</p>
          )}
        </div>

        {/* ── Payment ── */}
        <div className="card space-y-5">
          <h2 className="text-sm font-medium text-gray-700">Payment</h2>

          <div>
            <span className="label">Has the customer paid?</span>
            <div className="grid grid-cols-1 gap-2 min-[480px]:grid-cols-3" role="radiogroup" aria-label="Payment status">
              {[
                ['full',  'Paid in full', 'Whole amount received'],
                ['part',  'Part payment', 'Advance now, rest later'],
                ['later', 'Pay later',    'Nothing received yet'],
              ].map(([k, l, d]) => (
                <button key={k} type="button" role="radio" aria-checked={payStatus === k} onClick={() => setPayStatus(k)}
                  className={`rounded-lg border px-3 py-2.5 text-left transition-all ${payStatus === k
                    ? (k === 'full' ? 'border-green-500 bg-green-50 shadow-sm' : k === 'part' ? 'border-amber-500 bg-amber-50 shadow-sm' : 'border-red-400 bg-red-50 shadow-sm')
                    : 'border-gray-200 hover:border-gray-300'}`}>
                  <span className={`flex items-center gap-1.5 text-sm font-medium ${payStatus === k ? 'text-gray-900' : 'text-gray-600'}`}>
                    {payStatus === k && <Check size={14} />} {l}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-tight text-gray-500">{d}</span>
                </button>
              ))}
            </div>
          </div>

          {payStatus !== 'later' && (
            <div>
              <span className="label">Paid by</span>
              <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                {PAYMENT_MODES.map(({ key, label, icon: Icon }) => (
                  <button key={key} type="button" onClick={() => setPayMode(key)} aria-pressed={payMode === key}
                    className={`flex items-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium transition-all ${
                      payMode === key ? 'border-blue-500 bg-blue-50 text-blue-700 shadow-sm' : 'border-gray-200 text-gray-500 hover:border-gray-300'}`}>
                    <Icon size={16} /> {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-start gap-6">
            <div className="w-full max-w-xs space-y-5">
              {payStatus === 'part' && (
                <div>
                  <label className="label" htmlFor="part-amount">Amount paid now (₹) *</label>
                  <input id="part-amount" type="number" min={0} step="0.01" className="input text-lg font-semibold" placeholder="e.g. 5000"
                    value={partAmount} onChange={e => setPartAmount(e.target.value)} />
                  {paid > 0 && paid < total && <p className="mt-1 text-xs text-amber-700">{fmt(balance)} will be due. Record it later from the bill page.</p>}
                </div>
              )}
              {payStatus === 'full' && payMode === 'cash' && (
                <div>
                  <label className="label" htmlFor="cash-given">Cash given by customer (optional)</label>
                  <input id="cash-given" type="number" min={0} step="1" className="input" placeholder={fmt(total)}
                    value={cashGiven} onChange={e => setCashGiven(e.target.value)} />
                  {change > 0 && <p className="mt-1 text-sm font-medium text-green-700">Return {fmt(change)} change</p>}
                </div>
              )}
              {payStatus !== 'later' && payMode !== 'cash' && (
                <div>
                  <label className="label" htmlFor="pay-ref">
                    {payMode === 'upi' ? 'UPI transaction ID' : payMode === 'card' ? 'Card – last 4 digits / approval code' : 'Cheque number'} (optional)
                  </label>
                  <input id="pay-ref" className="input" maxLength={100} value={payRef} onChange={e => setPayRef(e.target.value)} />
                </div>
              )}

              <div>
                <label className="label" htmlFor="bill-disc">Overall discount</label>
                <div className="flex gap-2">
                  <div className="flex shrink-0 rounded-md bg-gray-100 p-0.5 text-sm" role="group" aria-label="Discount type">
                    {[['amount', '₹'], ['percent', '%']].map(([k, l]) => (
                      <button key={k} type="button" onClick={() => setDiscType(k)} aria-pressed={discType === k}
                        className={`w-10 rounded py-1.5 font-medium transition-colors ${discType === k ? 'bg-white text-gray-800 shadow' : 'text-gray-500'}`}>{l}</button>
                    ))}
                  </div>
                  <input id="bill-disc" type="number" min={0} max={discType === 'percent' ? 100 : undefined} step="0.01" className="input"
                    placeholder={discType === 'percent' ? 'e.g. 10' : 'e.g. 500'} value={discValue} onChange={e => setDiscValue(e.target.value)} />
                </div>
                {discNum > 0 && (
                  <input className="input mt-2 text-sm" placeholder="Reason (optional) — e.g. festive offer" maxLength={120}
                    value={discReason} onChange={e => setDiscReason(e.target.value)} />
                )}
                {billDisc > 0 && discType === 'percent' && <p className="mt-1 text-xs text-gray-500">{discNum}% of {fmt(subtotal)} = {fmt(billDisc)}</p>}
              </div>
            </div>

            <dl className="w-full space-y-2 rounded-lg bg-gray-50 p-4 text-sm tabular-nums sm:ml-auto sm:max-w-sm">
              <SumRow label="Items total" value={fmt(gross)} />
              {itemDisc > 0 && <SumRow label="Item discounts" value={`− ${fmt(itemDisc)}`} valueClass="text-red-600" />}
              {billDisc > 0 && <SumRow label={`Bill discount${discType === 'percent' ? ` (${discNum}%)` : ''}`} value={`− ${fmt(billDisc)}`} valueClass="text-red-600" />}
              <SumRow label="Total" value={fmt(total)} className="border-t border-gray-200 pt-2 text-base font-semibold" labelClass="text-gray-900" />
              {totalDisc > 0 && <SumRow label="Customer saves" value={fmt(totalDisc)} className="text-xs font-medium" labelClass="text-green-700" valueClass="text-green-700" />}
              {total > 0 && (
                <>
                  <SumRow label="Received" value={fmt(paid)} className="border-t border-dashed border-gray-200 pt-2" labelClass="text-green-700" valueClass="text-green-700" />
                  {balance <= 0
                    ? <SumRow label="Fully paid" value={<Check size={16} className="ml-auto" />} className="font-semibold" labelClass="text-green-700" valueClass="text-green-700" />
                    : <SumRow label="Balance due" value={fmt(balance)} className="font-semibold" labelClass="text-red-600" valueClass="text-red-600" />}
                  {change > 0 && <SumRow label="Change to return" value={fmt(change)} labelClass="text-green-700" valueClass="text-green-700" />}
                </>
              )}
            </dl>
          </div>
        </div>

        {/* ── Actions ── */}
        <div className="sticky bottom-[calc(3.9rem+env(safe-area-inset-bottom))] z-30 -mx-4 border-t border-gray-200 bg-white/95 px-4 py-3 backdrop-blur md:bottom-0 md:mx-0 md:rounded-xl md:border md:px-5 md:shadow-[0_-8px_24px_-16px_rgba(11,20,36,0.25)]">
          <div className="flex items-center gap-3">
            <div className="mr-auto min-w-0">
              <p className="text-[0.66rem] uppercase tracking-[0.16em] text-gray-400">{itemCount} item{itemCount === 1 ? '' : 's'} · Total</p>
              <p className="truncate text-lg font-semibold text-ink">{fmt(total)}</p>
            </div>
            <button type="button" onClick={handleCancel} disabled={createMutation.isPending} className="btn-secondary">
              <X size={15} /> <span>Cancel</span>
            </button>
            <button type="submit" disabled={createMutation.isPending || items.length === 0} className="btn-primary min-w-[9.5rem]">
              {createMutation.isPending ? <><Loader2 size={15} className="animate-spin" /> Saving…</> : <><Check size={15} /> Save bill</>}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

function SumRow({ label, value, className = '', labelClass = 'text-gray-500', valueClass = 'text-gray-900' }) {
  return (
    <div className={`flex items-center justify-between gap-6 ${className}`}>
      <dt className={`min-w-0 ${labelClass}`}>{label}</dt>
      <dd className={`shrink-0 text-right ${valueClass}`}>{value}</dd>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-4 px-4 py-2.5">
      <dt className="shrink-0 text-gray-500">{label}</dt>
      <dd className="min-w-0 text-right tabular-nums text-ink">{value}</dd>
    </div>
  );
}

function CustomerCard({ c, others }) {
  const initials = c.name.split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  return (
    <div className="rounded-lg border border-green-200 bg-green-50/60 p-4">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-semibold text-ivory">{initials}</div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink">{c.name}</p>
          <p className="text-sm text-gray-600">{c.phone}{c.email ? <> · <span className="break-all">{c.email}</span></> : <span className="text-gray-400"> · no email saved</span>}</p>
          {c.address && <p className="mt-0.5 text-xs text-gray-500">{c.address}</p>}
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
        <Stat label="Bills" value={c.bills_count} />
        <Stat label="Total spent" value={fmt(c.total_spent)} />
        <Stat label="Last visit" value={c.last_bill?.bill_date ? new Date(c.last_bill.bill_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'} />
      </div>
      {c.notes && <p className="mt-3 rounded bg-white/70 px-3 py-2 text-xs text-gray-600">{c.notes}</p>}
      {others > 0 && <p className="mt-2 text-xs text-amber-700">{others} other customer{others === 1 ? '' : 's'} share this number — showing the most recently updated.</p>}
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-md bg-white/80 px-2 py-2">
      <p className="text-[0.6rem] uppercase tracking-[0.14em] text-gray-400">{label}</p>
      <p className="mt-0.5 truncate text-sm font-medium text-ink">{value}</p>
    </div>
  );
}

function EmailStatus({ saved, resend }) {
  const [addr, setAddr] = useState(saved.email?.to ?? '');
  const st = saved.email?.status;

  if (st === 'sent') {
    return (
      <p className="flex items-center justify-center gap-2 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">
        <MailCheck size={16} /> E-bill sent to <span className="break-all font-medium">{saved.email.to}</span>
      </p>
    );
  }

  return (
    <div className={`space-y-2 rounded-lg px-3 py-3 text-left text-sm ${st === 'failed' ? 'bg-amber-50 text-amber-800' : 'bg-gray-50 text-gray-600'}`}>
      <p className="flex items-center gap-2">
        {st === 'failed' ? <MailWarning size={16} /> : <Mail size={16} />}
        {st === 'failed' ? (saved.email.message ?? 'The bill was saved, but the email could not be sent.') : 'Email the bill to the customer?'}
      </p>
      <div className="flex gap-2">
        <input type="email" className="input !py-2" placeholder="customer@example.com" value={addr} onChange={e => setAddr(e.target.value)} />
        <button type="button" className="btn-secondary shrink-0 !py-2" disabled={!isValidEmail(addr) || resend.isPending}
          onClick={() => resend.mutate(addr.trim())}>
          {resend.isPending ? <Loader2 size={14} className="animate-spin" /> : <Mail size={14} />} Send
        </button>
      </div>
    </div>
  );
}
