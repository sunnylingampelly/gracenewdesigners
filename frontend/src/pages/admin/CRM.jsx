import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { leadsApi, customersApi } from '../../api/client';
import { Plus, Search, UserPlus, X, Check, Loader2, AlertCircle, Mail, CheckCircle2, Users, Sparkles } from 'lucide-react';
import { format } from 'date-fns';
import clsx from 'clsx';
import PhoneField from '../../components/admin/PhoneField';
import { DEFAULT_COUNTRY, isValidPhone, phoneError, toE164, isValidEmail } from '../../lib/phone';

const STATUS_COLORS = {
  new:                  'bg-blue-100 text-blue-700',
  contacted:            'bg-cyan-100 text-cyan-700',
  qualified:            'bg-indigo-100 text-indigo-700',
  consultation_planned: 'bg-purple-100 text-purple-700',
  quote_shared:         'bg-amber-100 text-amber-700',
  follow_up:            'bg-orange-100 text-orange-700',
  won:                  'bg-green-100 text-green-700',
  lost:                 'bg-red-100 text-red-700',
  not_proceeding:       'bg-gray-100 text-gray-500',
};

const SOURCES = [
  ['walk_in', 'Walk-in'], ['whatsapp', 'WhatsApp'], ['instagram', 'Instagram'], ['google', 'Google'],
  ['website', 'Website'], ['referral', 'Referral'], ['other', 'Other'],
];

function apiError(err, fallback) {
  const d = err?.response?.data;
  if (!err?.response) return 'Could not reach the server. Check your connection and try again.';
  const first = d?.errors && Object.values(d.errors).flat()[0];
  if (first) return first;
  if (d?.message && err.response.status < 500) return d.message;
  return fallback;
}

export default function CRM() {
  const [tab, setTab] = useState('customers'); // leads | customers
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null);     // 'customer' | 'lead' | null
  const [notice, setNotice] = useState('');
  const qc = useQueryClient();

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  const leadsQ = useQuery({
    queryKey: ['leads', search],
    queryFn:  () => leadsApi.list({ search, per_page: 50 }).then(r => r.data.data),
    enabled:  tab === 'leads',
  });

  const customersQ = useQuery({
    queryKey: ['customers', search],
    queryFn:  () => customersApi.list({ search, per_page: 50 }).then(r => r.data.data),
    enabled:  tab === 'customers',
  });

  const active = tab === 'leads' ? leadsQ : customersQ;

  return (
    <div className="space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Clients</h1>
        <div className="flex gap-2">
          <button onClick={() => setModal('lead')} className="btn-secondary"><Sparkles size={15} /> New lead</button>
          <button onClick={() => setModal('customer')} className="btn-primary"><UserPlus size={15} /> Add customer</button>
        </div>
      </div>

      {notice && (
        <div role="status" className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-3 py-2.5 text-sm text-green-700">
          <CheckCircle2 size={16} /> {notice}
        </div>
      )}

      <div className="flex gap-1 border-b border-gray-200">
        {[['customers', 'Customers'], ['leads', 'Leads']].map(([t, l]) => (
          <button key={t} onClick={() => setTab(t)}
            className={clsx('-mb-px border-b-2 px-4 py-2 text-sm font-medium transition-colors',
              tab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700')}>
            {l}
          </button>
        ))}
      </div>

      <div className="relative w-full max-w-xs">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input className="input pl-8 text-sm" placeholder="Search name, phone or email…"
          value={search} onChange={e => setSearch(e.target.value)} />
      </div>

      {active.isError && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
          <AlertCircle size={16} /> {apiError(active.error, 'Could not load this list.')}
          <button className="ml-auto underline" onClick={() => active.refetch()}>Retry</button>
        </div>
      )}

      {tab === 'leads' && (
        <div className="card overflow-x-auto p-0">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-gray-200 bg-gray-50">
              <tr className="text-left">
                {['Name', 'Contact', 'Source', 'Occasion', 'Follow-up', 'Status', 'Staff'].map(h => (
                  <th key={h} className="px-4 py-3 text-xs font-medium uppercase text-gray-500">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {leadsQ.data?.map(lead => (
                <tr key={lead.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium">{lead.name}</td>
                  <td className="px-4 py-3 text-xs text-gray-500">{lead.phone ?? '—'}</td>
                  <td className="px-4 py-3 text-xs text-gray-500">{SOURCES.find(s => s[0] === lead.source)?.[1] ?? lead.source ?? '—'}</td>
                  <td className="px-4 py-3 text-xs text-gray-500">{lead.occasion ?? '—'}</td>
                  <td className="px-4 py-3 text-xs">
                    {lead.follow_up_date
                      ? <span className={clsx(new Date(lead.follow_up_date) < new Date() ? 'font-medium text-red-600' : 'text-gray-600')}>
                          {format(new Date(lead.follow_up_date), 'd MMM')}
                        </span>
                      : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`badge ${STATUS_COLORS[lead.status] ?? 'bg-gray-100 text-gray-500'}`}>{lead.status.replace(/_/g, ' ')}</span>
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-500">{lead.assignee?.name ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Empty q={leadsQ} search={search} label="leads" onAdd={() => setModal('lead')} />
        </div>
      )}

      {tab === 'customers' && (
        <div className="card overflow-x-auto p-0">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="border-b border-gray-200 bg-gray-50">
              <tr className="text-left">
                {['Name', 'Phone', 'Email', 'Preferred contact', 'Bills', 'Added'].map(h => (
                  <th key={h} className="px-4 py-3 text-xs font-medium uppercase text-gray-500">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {customersQ.data?.map(c => (
                <tr key={c.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium">{c.name}</td>
                  <td className="px-4 py-3 text-gray-600">{c.phone ?? '—'}</td>
                  <td className="px-4 py-3 text-xs text-gray-500">{c.email ?? '—'}</td>
                  <td className="px-4 py-3 text-xs capitalize">{c.preferred_contact}</td>
                  <td className="px-4 py-3 text-xs text-gray-600">{c.bills_count ?? 0}</td>
                  <td className="px-4 py-3 text-xs text-gray-400">{format(new Date(c.created_at), 'd MMM yy')}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Empty q={customersQ} search={search} label="customers" onAdd={() => setModal('customer')} />
        </div>
      )}

      {modal === 'customer' && (
        <CustomerModal
          onClose={() => setModal(null)}
          onShowExisting={phone => { setModal(null); setTab('customers'); setSearch(phone); }}
          onSaved={c => {
            setModal(null); setTab('customers'); setSearch('');
            qc.invalidateQueries({ queryKey: ['customers'] });
            setNotice(`${c.name} has been added as a customer.`);
          }} />
      )}
      {modal === 'lead' && (
        <NewLeadModal
          onClose={() => setModal(null)}
          onSaved={l => {
            setModal(null); setTab('leads'); setSearch('');
            qc.invalidateQueries({ queryKey: ['leads'] });
            qc.invalidateQueries({ queryKey: ['customers'] });
            setNotice(`Lead for ${l.name} saved.`);
          }} />
      )}
    </div>
  );
}

function Empty({ q, search, label, onAdd }) {
  if (q.isLoading) return <p className="flex items-center justify-center gap-2 py-10 text-sm text-gray-400"><Loader2 size={15} className="animate-spin" /> Loading…</p>;
  if (q.isError || q.data?.length) return null;
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-sm text-gray-400">
      <Users size={22} />
      {search ? `No ${label} match "${search}".` : `No ${label} yet.`}
      {!search && <button onClick={onAdd} className="btn-secondary !py-1.5 text-xs"><Plus size={14} /> Add the first one</button>}
    </div>
  );
}

/* ── Shared modal shell ───────────────────────────────────────── */
function Modal({ title, subtitle, icon: Icon, onClose, busy, children, footer }) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape' && !busy) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, busy]);

  return createPortal(
    <div className="admin fixed inset-0 z-[60] flex items-end justify-center bg-black/40 sm:items-center sm:p-4" role="dialog" aria-modal="true"
      onMouseDown={e => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className="flex max-h-[94vh] w-full flex-col rounded-t-2xl bg-white shadow-2xl sm:max-w-lg sm:rounded-2xl">
        <div className="flex items-start gap-3 border-b border-gray-100 px-6 py-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-700"><Icon size={18} /></div>
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold text-ink">{title}</h2>
            {subtitle && <p className="text-sm text-gray-500">{subtitle}</p>}
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Close" className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"><X size={18} /></button>
        </div>
        <div className="flex-1 space-y-4 overflow-auto px-6 py-5">{children}</div>
        <div className="flex flex-col-reverse gap-2 border-t border-gray-100 px-6 py-4 sm:flex-row sm:justify-end">{footer}</div>
      </div>
    </div>,
    document.body
  );
}

function ErrorBox({ children }) {
  if (!children) return null;
  return (
    <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
      <AlertCircle size={16} className="mt-0.5 shrink-0" /> <span>{children}</span>
    </div>
  );
}

function SaveButtons({ onCancel, busy, label, form }) {
  return (
    <>
      <button type="button" onClick={onCancel} disabled={busy} className="btn-secondary"><X size={15} /> Cancel</button>
      <button type="submit" form={form} disabled={busy} className="btn-primary min-w-[9rem]">
        {busy ? <><Loader2 size={15} className="animate-spin" /> Saving…</> : <><Check size={15} /> {label}</>}
      </button>
    </>
  );
}

/* ── Add customer ─────────────────────────────────────────────── */
function CustomerModal({ onClose, onSaved, onShowExisting }) {
  const [country, setCountry] = useState(DEFAULT_COUNTRY);
  const [phone, setPhone] = useState('');
  const [f, setF] = useState({ name: '', email: '', address: '', preferred_contact: 'whatsapp', notes: '', marketing_consent: false });
  const [tried, setTried] = useState(false);
  const [error, setError] = useState('');
  const [existing, setExisting] = useState(null);
  const set = (k, v) => setF(p => ({ ...p, [k]: v }));

  const mutation = useMutation({
    mutationFn: () => customersApi.create({
      ...f, name: f.name.trim(), email: f.email.trim() || null, address: f.address.trim() || null,
      notes: f.notes.trim() || null, phone: toE164(country, phone),
    }),
    onSuccess: res => onSaved(res.data),
    onError: err => {
      setExisting(err.response?.data?.existing ?? null);
      setError(apiError(err, 'The customer could not be saved because of a server problem. Please try again.'));
    },
  });

  function submit(e) {
    e.preventDefault();
    setTried(true); setExisting(null);
    if (!f.name.trim()) return setError('Customer name is required.');
    if (!phone) return setError('Mobile number is required.');
    if (!isValidPhone(country, phone)) return setError(phoneError(country, phone));
    if (f.email.trim() && !isValidEmail(f.email)) return setError('Enter a valid email address, or leave it empty.');
    if (f.preferred_contact === 'email' && !f.email.trim()) return setError('Add an email address, or choose another preferred contact.');
    setError('');
    mutation.mutate();
  }

  const busy = mutation.isPending;
  return (
    <Modal title="Add customer" subtitle="Saved customers can be found by mobile number when billing." icon={UserPlus}
      onClose={onClose} busy={busy} footer={<SaveButtons onCancel={onClose} busy={busy} label="Save customer" form="customer-form" />}>
      <form id="customer-form" onSubmit={submit} noValidate className="space-y-4">
        <ErrorBox>{error}</ErrorBox>
        {existing && (
          <button type="button" onClick={() => onShowExisting(existing.phone)} className="text-sm text-blue-700 underline">
            Show {existing.name} in the customer list
          </button>
        )}

        <div>
          <label className="label" htmlFor="c-name">Full name *</label>
          <input id="c-name" className={clsx('input', tried && !f.name.trim() && '!border-red-300')} value={f.name}
            onChange={e => set('name', e.target.value)} placeholder="Customer name" autoComplete="off" autoFocus />
        </div>
        <div>
          <label className="label" htmlFor="c-phone">Mobile number *</label>
          <PhoneField id="c-phone" country={country} number={phone} onCountry={setCountry} onNumber={setPhone} touched={tried} />
        </div>
        <div>
          <label className="label" htmlFor="c-email">Email</label>
          <div className="relative">
            <Mail size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input id="c-email" type="email" inputMode="email" autoComplete="off"
              className={clsx('input pl-9', f.email && !isValidEmail(f.email) && tried && '!border-red-300')}
              value={f.email} onChange={e => set('email', e.target.value)} placeholder="customer@example.com" />
          </div>
          <p className="mt-1 text-xs text-gray-400">Used to email bills.</p>
        </div>
        <div>
          <span className="label">Preferred contact</span>
          <div className="flex gap-1 rounded bg-gray-100 p-0.5 text-sm">
            {[['whatsapp', 'WhatsApp'], ['phone', 'Phone'], ['email', 'Email']].map(([k, l]) => (
              <button key={k} type="button" onClick={() => set('preferred_contact', k)} aria-pressed={f.preferred_contact === k}
                className={clsx('flex-1 rounded px-3 py-1.5 transition-colors', f.preferred_contact === k ? 'bg-white font-medium text-gray-800 shadow' : 'text-gray-500')}>
                {l}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="label" htmlFor="c-address">Address</label>
          <textarea id="c-address" className="input" rows={2} value={f.address} onChange={e => set('address', e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="c-notes">Notes</label>
          <textarea id="c-notes" className="input" rows={2} value={f.notes} onChange={e => set('notes', e.target.value)}
            placeholder="Measurements, preferences, occasion…" />
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-700">
          <input type="checkbox" className="h-4 w-4 rounded border-gray-300" checked={f.marketing_consent}
            onChange={e => set('marketing_consent', e.target.checked)} />
          Happy to receive offers and new-collection updates
        </label>
      </form>
    </Modal>
  );
}

/* ── New lead ─────────────────────────────────────────────────── */
function NewLeadModal({ onClose, onSaved }) {
  const [country, setCountry] = useState(DEFAULT_COUNTRY);
  const [phone, setPhone] = useState('');
  const [f, setF] = useState({ name: '', email: '', source: 'walk_in', occasion: '', follow_up_date: '', notes: '' });
  const [tried, setTried] = useState(false);
  const [error, setError] = useState('');
  const set = (k, v) => setF(p => ({ ...p, [k]: v }));

  const mutation = useMutation({
    mutationFn: () => leadsApi.create({
      name: f.name.trim(), phone: phone ? toE164(country, phone) : null, email: f.email.trim() || null,
      source: f.source, occasion: f.occasion.trim() || null, follow_up_date: f.follow_up_date || null, notes: f.notes.trim() || null,
    }),
    onSuccess: res => onSaved(res.data),
    onError: err => setError(apiError(err, 'The lead could not be saved because of a server problem. Please try again.')),
  });

  function submit(e) {
    e.preventDefault();
    setTried(true);
    if (!f.name.trim()) return setError('Name is required.');
    if (phone && !isValidPhone(country, phone)) return setError(phoneError(country, phone));
    if (f.email.trim() && !isValidEmail(f.email)) return setError('Enter a valid email address, or leave it empty.');
    setError('');
    mutation.mutate();
  }

  const busy = mutation.isPending;
  return (
    <Modal title="New lead" subtitle="With a mobile number, the person is also saved as a customer." icon={Sparkles}
      onClose={onClose} busy={busy} footer={<SaveButtons onCancel={onClose} busy={busy} label="Save lead" form="lead-form" />}>
      <form id="lead-form" onSubmit={submit} noValidate className="space-y-4">
        <ErrorBox>{error}</ErrorBox>
        <div>
          <label className="label" htmlFor="l-name">Name *</label>
          <input id="l-name" className={clsx('input', tried && !f.name.trim() && '!border-red-300')} value={f.name}
            onChange={e => set('name', e.target.value)} autoComplete="off" autoFocus />
        </div>
        <div>
          <label className="label" htmlFor="l-phone">Mobile number</label>
          <PhoneField id="l-phone" country={country} number={phone} onCountry={setCountry} onNumber={setPhone} touched={tried} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="l-email">Email</label>
            <input id="l-email" type="email" className="input" value={f.email} onChange={e => set('email', e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="l-source">Source</label>
            <select id="l-source" className="input" value={f.source} onChange={e => set('source', e.target.value)}>
              {SOURCES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="l-occasion">Occasion</label>
            <input id="l-occasion" className="input" value={f.occasion} onChange={e => set('occasion', e.target.value)} placeholder="Wedding, reception…" />
          </div>
          <div>
            <label className="label" htmlFor="l-follow">Follow-up date</label>
            <input id="l-follow" type="date" className="input" value={f.follow_up_date} onChange={e => set('follow_up_date', e.target.value)} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="l-notes">Notes</label>
          <textarea id="l-notes" className="input" rows={2} value={f.notes} onChange={e => set('notes', e.target.value)} />
        </div>
      </form>
    </Modal>
  );
}
