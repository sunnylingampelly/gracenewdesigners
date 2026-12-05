import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { salesApi, modificationRequestsApi } from '../../api/client';
import { useAuthStore } from '../../store/authStore';
import { ArrowLeft, Printer, XCircle, MessageSquare, Clock, CheckCircle2, AlertCircle, Mail, MailCheck, Loader2, X, Send, RotateCcw, Wallet, Banknote, CreditCard, Smartphone, CheckSquare, Ban, Check } from 'lucide-react';
import { format as formatDate, isValid } from 'date-fns';
import { isValidEmail } from '../../lib/phone';

// Never let one bad date blank the whole page.
const format = (value, pattern) => {
  const d = value instanceof Date ? value : new Date(value);
  return value && isValid(d) ? formatDate(d, pattern) : '—';
};

const fmt = n => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });

const STATUS_COLORS = {
  draft:    'bg-gray-100 text-gray-600',
  posted:   'bg-red-50 text-red-700',
  paid:     'bg-green-100 text-green-700',
  partial:  'bg-amber-100 text-amber-700',
  void:     'bg-red-100 text-red-700',
  refunded: 'bg-purple-100 text-purple-700',
};

const PAYMENT_MODE_COLORS = {
  cash:   'bg-green-50 text-green-700',
  card:   'bg-blue-50 text-blue-700',
  upi:    'bg-indigo-50 text-indigo-700',
  cheque: 'bg-amber-50 text-amber-700',
};

const MOD_STATUS = {
  pending:   { icon: Clock,        color: 'text-amber-600 bg-amber-50 border-amber-200' },
  approved:  { icon: CheckCircle2, color: 'text-green-700 bg-green-50 border-green-200' },
  rejected:  { icon: XCircle,      color: 'text-red-600 bg-red-50 border-red-200'       },
  completed: { icon: CheckCircle2, color: 'text-blue-700 bg-blue-50 border-blue-200'    },
};

export default function SaleDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { user, hasPermission } = useAuthStore();
  const isAdmin = user?.role === 'super_admin' || hasPermission('users');

  const [showModModal, setShowModModal] = useState(false);
  const [showEmail, setShowEmail]       = useState(false);
  const [modReason, setModReason]       = useState('');
  const [adminNotes, setAdminNotes]     = useState({});

  const { data: bill, isLoading, error } = useQuery({
    queryKey: ['sale', id],
    queryFn:  () => salesApi.get(id).then(r => r.data),
  });

  const { data: modRequests = [] } = useQuery({
    queryKey: ['mod-requests', id],
    queryFn:  () => modificationRequestsApi.forBill(id).then(r => r.data),
    enabled:  !!id,
  });

  const [dialog, setDialog] = useState(null);   // 'void' | 'restore' | 'pay' | null
  const [flash, setFlash]   = useState('');
  useEffect(() => { if (!flash) return; const t = setTimeout(() => setFlash(''), 4500); return () => clearTimeout(t); }, [flash]);
  const refresh = msg => {
    qc.invalidateQueries({ queryKey: ['sale', id] });
    qc.invalidateQueries({ queryKey: ['sales'] });
    setDialog(null);
    if (msg) setFlash(msg);
  };

  const submitModMutation = useMutation({
    mutationFn: () => modificationRequestsApi.create(id, { reason: modReason }),
    onSuccess:  () => {
      setShowModModal(false);
      setModReason('');
      qc.invalidateQueries({ queryKey: ['mod-requests', id] });
    },
  });

  const reviewModMutation = useMutation({
    mutationFn: ({ reqId, status, notes }) =>
      modificationRequestsApi.update(reqId, { status, admin_notes: notes }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['mod-requests', id] }),
  });

  if (isLoading) return <div className="p-8 text-gray-400">Loading bill…</div>;
  if (error || !bill?.id) return (
    <div className="p-8 space-y-3">
      <p className="text-red-500">This bill could not be loaded.</p>
      <button onClick={() => navigate('/admin/sales')} className="btn-secondary"><ArrowLeft size={15} /> Back to sales</button>
    </div>
  );

  const customer      = bill.customer?.name ?? bill.walk_in_name ?? 'Walk-in';
  const phone         = bill.customer?.phone ?? bill.walk_in_phone ?? '—';
  const hasPending    = modRequests.some(r => r.status === 'pending');
  const canVoid       = bill.status !== 'void' && bill.status !== 'refunded';
  const due           = Math.max(0, Number(bill.total_amount) - Number(bill.amount_paid));
  const canPay        = due > 0 && !['void', 'draft', 'refunded'].includes(bill.status);
  const statusLabel   = { paid: 'Paid', partial: 'Part paid', posted: 'Payment due', void: 'Voided', draft: 'Draft', refunded: 'Refunded' }[bill.status] ?? bill.status;

  return (
    <div className="p-4 md:p-6 max-w-3xl">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6 flex-wrap">
        <button onClick={() => navigate('/admin/sales')} className="text-gray-400 hover:text-gray-700 transition-colors">
          <ArrowLeft size={20} />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-xl font-semibold font-mono">{bill.bill_number}</h1>
            <span className={`badge ${STATUS_COLORS[bill.status] ?? 'bg-gray-100 text-gray-500'}`}>{statusLabel}</span>
          </div>
          <p className="text-sm text-gray-500 mt-0.5">
            {format(new Date(bill.bill_date), 'd MMMM yyyy')} · Created by {bill.creator?.name ?? '—'}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => window.print()} className="btn-secondary flex items-center gap-2 text-xs">
            <Printer size={14} /> Print
          </button>
          {bill.status !== 'void' && (
            <button onClick={() => setShowEmail(true)} className="btn-secondary flex items-center gap-2 text-xs">
              <Mail size={14} /> {bill.emailed_at ? 'Email again' : 'Email bill'}
            </button>
          )}

          {canPay && (
            <button onClick={() => setDialog('pay')} className="btn-primary flex items-center gap-2 text-xs">
              <Wallet size={14} /> Record payment
            </button>
          )}

          {/* Admin: Void / Restore */}
          {isAdmin && canVoid && (
            <button onClick={() => setDialog('void')}
              className="flex items-center gap-2 text-xs border border-red-200 text-red-600 bg-red-50 hover:bg-red-100 rounded px-3 py-1.5 transition-colors">
              <XCircle size={14} /> Void bill
            </button>
          )}
          {isAdmin && bill.status === 'void' && (
            <button onClick={() => setDialog('restore')} className="btn-secondary flex items-center gap-2 text-xs">
              <RotateCcw size={14} /> Restore bill
            </button>
          )}

          {/* Staff: Request Modification */}
          {!isAdmin && canVoid && !hasPending && (
            <button onClick={() => setShowModModal(true)}
              className="flex items-center gap-2 text-xs border border-amber-200 text-amber-700 bg-amber-50 hover:bg-amber-100 rounded px-3 py-1.5 transition-colors">
              <MessageSquare size={14} /> Request Modification
            </button>
          )}

          {/* Staff: Pending indicator */}
          {!isAdmin && hasPending && (
            <span className="flex items-center gap-2 text-xs text-amber-600 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded">
              <Clock size={13} /> Modification Pending
            </span>
          )}
        </div>
      </div>

      {flash && (
        <div role="status" className="mb-4 flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-3 py-2.5 text-sm text-green-700">
          <CheckCircle2 size={16} /> {flash}
        </div>
      )}

      {bill.status === 'void' && (
        <div className="mb-4 flex flex-wrap items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <Ban size={18} className="mt-0.5 shrink-0" />
          <div className="flex-1">
            <p className="font-medium">This bill is voided — it doesn't count in sales, reports or day close.</p>
            <p className="text-red-700/80">
              {bill.voided_at ? <>Voided {format(bill.voided_at, 'd MMM yyyy, h:mm a')}{bill.voider?.name ? ` by ${bill.voider.name}` : ''}. </> : null}
              {bill.void_reason ? <>Reason: “{bill.void_reason}”</> : null}
            </p>
          </div>
          {isAdmin && (
            <button onClick={() => setDialog('restore')} className="btn-secondary !py-1.5 text-xs"><RotateCcw size={14} /> Restore</button>
          )}
        </div>
      )}

      {canPay && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <AlertCircle size={18} className="shrink-0" />
          <p className="flex-1"><span className="font-semibold">{fmt(due)} is still due</span> on this bill. When the customer pays, record it here.</p>
          <button onClick={() => setDialog('pay')} className="btn-primary !py-1.5 text-xs"><Wallet size={14} /> Record payment</button>
        </div>
      )}

      {/* Customer & Meta */}
      <div className="grid md:grid-cols-2 gap-4 mb-5">
        <div className="card space-y-2">
          <h2 className="text-xs font-medium text-gray-500 uppercase tracking-wide">Customer</h2>
          <p className="font-medium">{customer}</p>
          <p className="text-sm text-gray-500">{phone}</p>
          {(bill.customer_email || bill.customer?.email) && <p className="text-sm text-gray-400">{bill.customer_email || bill.customer.email}</p>}
          {bill.emailed_at && (
            <p className="flex items-center gap-1.5 text-xs text-green-700"><MailCheck size={13} /> E-bill sent {format(bill.emailed_at, 'd MMM yyyy, h:mm a')}</p>
          )}
        </div>
        <div className="card space-y-2">
          <h2 className="text-xs font-medium text-gray-500 uppercase tracking-wide">Bill Details</h2>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Bill Date</span>
            <span>{format(new Date(bill.bill_date), 'd MMM yyyy')}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Created By</span>
            <span>{bill.creator?.name ?? '—'}</span>
          </div>
          {bill.notes && (
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Notes</span>
              <span className="text-right max-w-[200px]">{bill.notes}</span>
            </div>
          )}
        </div>
      </div>

      {/* Line Items */}
      <div className="card p-0 overflow-hidden mb-4">
        <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
          <h2 className="text-sm font-medium text-gray-700">Items</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[500px]">
            <thead>
              <tr className="border-b border-gray-100 text-left text-xs text-gray-500 uppercase">
                <th className="px-4 py-2">Product</th>
                <th className="px-4 py-2 text-right w-16">Qty</th>
                <th className="px-4 py-2 text-right w-24">Price</th>
                <th className="px-4 py-2 text-right w-20">Disc%</th>
                <th className="px-4 py-2 text-right w-24">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {bill.line_items?.map((item, i) => (
                <tr key={i}>
                  <td className="px-4 py-3">
                    <p className="font-medium">{item.variant?.product?.name ?? '—'}</p>
                    <p className="text-xs text-gray-400">{item.variant?.sku} {item.variant?.size ? `· ${item.variant.size}` : ''}</p>
                  </td>
                  <td className="px-4 py-3 text-right">{item.quantity}</td>
                  <td className="px-4 py-3 text-right">{fmt(item.unit_price)}</td>
                  <td className="px-4 py-3 text-right text-gray-500">{Number(item.discount_percent) > 0 ? `${Number(item.discount_percent)}%` : '—'}</td>
                  <td className="px-4 py-3 text-right font-medium">{fmt(item.line_total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="border-t border-gray-100 px-4 py-3 flex flex-col items-end gap-1 text-sm">
          {(() => {
            const gross    = (bill.line_items ?? []).reduce((s, li) => s + Number(li.unit_price) * Number(li.quantity), 0);
            const itemDisc = (bill.line_items ?? []).reduce((s, li) => s + Number(li.discount_amount || 0), 0);
            const billDisc = Number(bill.discount_amount || 0);
            return (
              <>
                <div className="flex gap-16">
                  <span className="text-gray-500">Items total</span>
                  <span>{fmt(gross)}</span>
                </div>
                {itemDisc > 0 && (
                  <div className="flex gap-16">
                    <span className="text-gray-500">Item discounts</span>
                    <span className="text-red-600">− {fmt(itemDisc)}</span>
                  </div>
                )}
                {billDisc > 0 && (
                  <div className="flex gap-16">
                    <span className="text-gray-500">Bill discount{bill.discount_reason ? ` (${bill.discount_reason})` : ''}</span>
                    <span className="text-red-600">− {fmt(billDisc)}</span>
                  </div>
                )}
                {itemDisc + billDisc > 0 && (
                  <div className="flex gap-16 text-xs font-medium text-green-700">
                    <span>Total savings</span>
                    <span>{fmt(itemDisc + billDisc)}</span>
                  </div>
                )}
              </>
            );
          })()}
          {bill.tax_amount > 0 && (
            <div className="flex gap-16">
              <span className="text-gray-500">Tax</span>
              <span>{fmt(bill.tax_amount)}</span>
            </div>
          )}
          <div className="flex gap-16 font-semibold text-base border-t border-gray-100 pt-1 mt-1 w-full justify-end">
            <span>Total</span>
            <span>{fmt(bill.total_amount)}</span>
          </div>
          <div className="flex gap-16 text-green-700">
            <span>Paid</span>
            <span>{fmt(bill.amount_paid)}</span>
          </div>
          {bill.amount_due > 0 && (
            <div className="flex gap-16 text-red-700 font-medium">
              <span>Due</span>
              <span>{fmt(bill.amount_due)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Payments */}
      {bill.payments?.length > 0 && (
        <div className="card p-0 overflow-hidden mb-4">
          <div className="px-4 py-3 border-b border-gray-100 bg-gray-50">
            <h2 className="text-sm font-medium text-gray-700">Payments</h2>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-xs text-gray-500 uppercase text-left">
                <th className="px-4 py-2">Date</th>
                <th className="px-4 py-2">Mode</th>
                <th className="px-4 py-2">Reference</th>
                <th className="px-4 py-2 hidden sm:table-cell">Received by</th>
                <th className="px-4 py-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {bill.payments.map((p, i) => (
                <tr key={i}>
                  <td className="px-4 py-2 text-gray-500">{format(new Date(p.payment_date ?? p.created_at), 'd MMM yy')}</td>
                  <td className="px-4 py-2">
                    <span className={`badge ${PAYMENT_MODE_COLORS[p.mode] ?? 'bg-gray-100 text-gray-600'}`}>{p.mode}</span>
                  </td>
                  <td className="px-4 py-2 text-gray-400 font-mono text-xs">{p.reference ?? '—'}</td>
                  <td className="px-4 py-2 text-xs text-gray-500 hidden sm:table-cell">{p.receiver?.name ?? '—'}</td>
                  <td className="px-4 py-2 text-right font-medium">{fmt(p.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modification Requests */}
      {modRequests.length > 0 && (
        <div className="card p-0 overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 bg-gray-50 flex items-center gap-2">
            <MessageSquare size={14} className="text-gray-500" />
            <h2 className="text-sm font-medium text-gray-700">Modification Requests</h2>
          </div>
          <div className="divide-y divide-gray-100">
            {modRequests.map(req => {
              const st   = MOD_STATUS[req.status] ?? MOD_STATUS.pending;
              const Icon = st.icon;
              return (
                <div key={req.id} className="px-4 py-4 space-y-3">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div>
                      <p className="text-sm font-medium text-gray-800">{req.requester?.name ?? '—'}</p>
                      <p className="text-xs text-gray-400">{format(new Date(req.created_at), 'd MMM yyyy HH:mm')}</p>
                    </div>
                    <span className={`flex items-center gap-1.5 text-xs font-medium border px-2.5 py-1 rounded-full ${st.color}`}>
                      <Icon size={12} /> {req.status.charAt(0).toUpperCase() + req.status.slice(1)}
                    </span>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-3">
                    <p className="text-xs text-gray-500 mb-1 font-medium uppercase tracking-wide">Reason</p>
                    <p className="text-sm text-gray-700">{req.reason}</p>
                  </div>
                  {req.admin_notes && (
                    <div className="bg-blue-50 rounded-lg p-3">
                      <p className="text-xs text-blue-500 mb-1 font-medium uppercase tracking-wide">Admin Notes</p>
                      <p className="text-sm text-blue-800">{req.admin_notes}</p>
                      {req.reviewer && <p className="text-xs text-blue-400 mt-1">— {req.reviewer.name}</p>}
                    </div>
                  )}
                  {/* Admin review controls */}
                  {isAdmin && req.status === 'pending' && (
                    <div className="flex gap-2 flex-wrap items-center">
                      <input
                        type="text"
                        placeholder="Admin notes (optional)"
                        value={adminNotes[req.id] ?? ''}
                        onChange={e => setAdminNotes(n => ({ ...n, [req.id]: e.target.value }))}
                        className="flex-1 min-w-[180px] text-xs border border-gray-200 rounded px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-400"
                      />
                      <button
                        onClick={() => reviewModMutation.mutate({ reqId: req.id, status: 'approved', notes: adminNotes[req.id] ?? '' })}
                        disabled={reviewModMutation.isPending}
                        className="text-xs px-3 py-1.5 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50 transition-colors">
                        Approve
                      </button>
                      <button
                        onClick={() => reviewModMutation.mutate({ reqId: req.id, status: 'rejected', notes: adminNotes[req.id] ?? '' })}
                        disabled={reviewModMutation.isPending}
                        className="text-xs px-3 py-1.5 bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50 transition-colors">
                        Reject
                      </button>
                      <button
                        onClick={() => reviewModMutation.mutate({ reqId: req.id, status: 'completed', notes: adminNotes[req.id] ?? '' })}
                        disabled={reviewModMutation.isPending}
                        className="text-xs px-3 py-1.5 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 transition-colors">
                        Mark Complete
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Request Modification Modal */}
      {showModModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-xl p-6 max-w-md w-full space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
                <MessageSquare size={18} className="text-amber-600" />
              </div>
              <div>
                <h2 className="font-semibold text-[#0A1628]">Request Modification</h2>
                <p className="text-xs text-[#6B82A8]">Bill {bill.bill_number}</p>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0A1628] mb-1.5">
                Reason for modification <span className="text-red-500">*</span>
              </label>
              <textarea
                value={modReason}
                onChange={e => setModReason(e.target.value)}
                rows={4}
                placeholder="Describe what needs to be changed and why…"
                className="w-full border border-[#D4E2F4] rounded-lg px-3 py-2 text-sm text-[#0A1628] focus:outline-none focus:ring-2 focus:ring-[#29ABE2] resize-none"
              />
              <p className="text-xs text-[#6B82A8] mt-1">{modReason.length}/1000 · minimum 5 characters</p>
            </div>
            {submitModMutation.isError && (
              <div className="flex items-center gap-2 text-xs text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">
                <AlertCircle size={13} />
                {submitModMutation.error?.response?.data?.message ?? 'Failed to submit request.'}
              </div>
            )}
            <div className="flex gap-3">
              <button
                onClick={() => { setShowModModal(false); setModReason(''); }}
                className="flex-1 py-2.5 border border-[#D4E2F4] text-[#6B82A8] rounded-xl text-sm hover:bg-[#F5F8FF] transition-colors">
                Cancel
              </button>
              <button
                onClick={() => submitModMutation.mutate()}
                disabled={modReason.trim().length < 5 || submitModMutation.isPending}
                className="flex-1 py-2.5 bg-[#1565C0] text-white rounded-xl text-sm font-medium hover:bg-[#1255A3] disabled:opacity-50 transition-colors">
                {submitModMutation.isPending ? 'Submitting…' : 'Submit Request'}
              </button>
            </div>
          </div>
        </div>
      )}

      {dialog === 'pay' && <PaymentModal bill={bill} due={due} onClose={() => setDialog(null)} onDone={msg => refresh(msg)} />}
      {dialog === 'void' && (
        <ReasonModal tone="danger" icon={Ban} title={`Void bill ${bill.bill_number}?`}
          text="A voided bill stays in the history but no longer counts in sales, reports or day close. You can restore it later."
          placeholder="e.g. Entered twice by mistake" confirm="Void bill"
          action={reason => salesApi.void(bill.id, { reason })}
          onClose={() => setDialog(null)} onDone={() => refresh(`Bill ${bill.bill_number} voided.`)} />
      )}
      {dialog === 'restore' && (
        <ReasonModal tone="primary" icon={RotateCcw} title={`Restore bill ${bill.bill_number}?`}
          text="The bill will count again in sales and reports. Its status is worked out again from the payments recorded on it."
          placeholder="e.g. Voided the wrong bill" confirm="Restore bill"
          action={reason => salesApi.restore(bill.id, { reason })}
          onClose={() => setDialog(null)} onDone={() => refresh(`Bill ${bill.bill_number} restored.`)} />
      )}

      {showEmail && (
        <EmailBillModal bill={bill} onClose={() => setShowEmail(false)}
          onSent={() => qc.invalidateQueries({ queryKey: ['sale', id] })} />
      )}
    </div>
  );
}

function EmailBillModal({ bill, onClose, onSent }) {
  const [to, setTo] = useState(bill.customer_email || bill.customer?.email || '');
  const [sentTo, setSentTo] = useState(null);
  const send = useMutation({
    mutationFn: () => salesApi.email(bill.id, { email: to.trim() }),
    onSuccess: res => { setSentTo(res.data?.email?.to ?? to.trim()); onSent(); },
  });
  const busy = send.isPending;

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape' && !busy) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const err = send.error;
  const errMsg = err && (!err.response
    ? 'Could not reach the server. Check your connection and try again.'
    : err.response.status === 404
      ? 'The server is running an older version without e-bill emails. Deploy the latest update and try again.'
      : err.response.data?.errors ? Object.values(err.response.data.errors).flat()[0]
      : err.response.data?.message ?? 'The email could not be sent.');

  return createPortal(
    <div className="admin fixed inset-0 z-[60] flex items-end justify-center bg-black/40 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="email-bill-title"
      onMouseDown={e => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className="w-full rounded-t-2xl bg-white p-6 shadow-2xl sm:max-w-md sm:rounded-2xl">
        {sentTo ? (
          <div className="space-y-5 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-green-600"><MailCheck size={26} /></div>
            <div>
              <h2 id="email-bill-title" className="text-lg font-semibold text-ink">E-bill sent</h2>
              <p className="mt-1 text-sm text-gray-500">Bill {bill.bill_number} was emailed to <span className="break-all font-medium text-ink">{sentTo}</span>.</p>
            </div>
            <button type="button" className="btn-primary w-full" onClick={onClose} autoFocus>Done</button>
          </div>
        ) : (
          <form className="space-y-5" onSubmit={e => { e.preventDefault(); if (isValidEmail(to)) send.mutate(); }} noValidate>
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-700"><Mail size={18} /></div>
              <div className="flex-1">
                <h2 id="email-bill-title" className="text-lg font-semibold text-ink">Email this bill</h2>
                <p className="text-sm text-gray-500">The customer gets bill {bill.bill_number} as a branded e-bill.</p>
              </div>
              <button type="button" onClick={onClose} disabled={busy} aria-label="Close" className="rounded p-1 text-gray-400 hover:bg-gray-100"><X size={18} /></button>
            </div>
            <div>
              <label className="label" htmlFor="email-bill-to">Customer email</label>
              <input id="email-bill-to" type="email" inputMode="email" className="input" value={to} autoFocus
                onChange={e => setTo(e.target.value)} placeholder="customer@example.com" />
              {to && !isValidEmail(to) && <p className="mt-1 text-xs text-red-600">Enter a valid email address.</p>}
              {!bill.customer?.email && bill.customer && <p className="mt-1 text-xs text-gray-400">It will also be saved to {bill.customer.name}'s profile.</p>}
            </div>
            {errMsg && (
              <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                <AlertCircle size={16} className="mt-0.5 shrink-0" /> <span>{errMsg}</span>
              </div>
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}><X size={15} /> Cancel</button>
              <button type="submit" className="btn-primary min-w-[9rem]" disabled={busy || !isValidEmail(to)}>
                {busy ? <><Loader2 size={15} className="animate-spin" /> Sending…</> : <><Send size={15} /> Send e-bill</>}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}

function apiErr(err, fallback) {
  if (!err) return null;
  if (!err.response) return 'Could not reach the server. Check your connection and try again.';
  const d = err.response.data;
  if (err.response.status === 404 && /route/i.test(d?.message ?? '')) return 'The server is running an older version. Deploy the latest update and try again.';
  const first = d?.errors && Object.values(d.errors).flat()[0];
  return first || (err.response.status < 500 && d?.message) || fallback;
}

function Dialog({ children, onClose, busy, labelledBy }) {
  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape' && !busy) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [busy, onClose]);
  return createPortal(
    <div className="admin fixed inset-0 z-[60] flex items-end justify-center bg-black/40 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby={labelledBy}
      onMouseDown={e => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className="max-h-[94vh] w-full overflow-auto rounded-t-2xl bg-white p-6 shadow-2xl sm:max-w-md sm:rounded-2xl">{children}</div>
    </div>,
    document.body
  );
}

function ReasonModal({ tone, icon: Icon, title, text, placeholder, confirm, action, onClose, onDone }) {
  const [reason, setReason] = useState('');
  const m = useMutation({ mutationFn: () => action(reason.trim()), onSuccess: onDone });
  const ok = reason.trim().length >= 3;
  const danger = tone === 'danger';
  return (
    <Dialog onClose={onClose} busy={m.isPending} labelledBy="reason-title">
      <form className="space-y-5" onSubmit={e => { e.preventDefault(); if (ok) m.mutate(); }} noValidate>
        <div className="flex items-start gap-3">
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${danger ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-700'}`}><Icon size={18} /></div>
          <div>
            <h2 id="reason-title" className="text-lg font-semibold text-ink">{title}</h2>
            <p className="text-sm text-gray-500">{text}</p>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="reason-input">Reason *</label>
          <textarea id="reason-input" className="input" rows={2} maxLength={255} autoFocus value={reason}
            onChange={e => setReason(e.target.value)} placeholder={placeholder} />
          <p className="mt-1 text-xs text-gray-400">Saved in the audit log.</p>
        </div>
        {m.error && (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
            <AlertCircle size={16} className="mt-0.5 shrink-0" /> {apiErr(m.error, 'Something went wrong. Please try again.')}
          </div>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={m.isPending}><X size={15} /> Cancel</button>
          <button type="submit" disabled={!ok || m.isPending}
            className={danger ? 'btn bg-red-600 text-white hover:bg-red-700 min-w-[9rem]' : 'btn-primary min-w-[9rem]'}>
            {m.isPending ? <><Loader2 size={15} className="animate-spin" /> Saving…</> : <><Icon size={15} /> {confirm}</>}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

const PAY_MODES = [
  { key: 'cash', label: 'Cash', icon: Banknote },
  { key: 'upi', label: 'UPI', icon: Smartphone },
  { key: 'card', label: 'Card', icon: CreditCard },
  { key: 'cheque', label: 'Cheque', icon: CheckSquare },
];

function PaymentModal({ bill, due, onClose, onDone }) {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const [amount, setAmount] = useState(String(due));
  const [mode, setMode] = useState('cash');
  const [reference, setReference] = useState('');
  const [date, setDate] = useState(today);
  const amt = Math.round(Number(amount || 0) * 100) / 100;
  const tooMuch = amt > due;
  const m = useMutation({
    mutationFn: () => salesApi.addPayment(bill.id, { mode, amount: amt, reference: reference.trim() || null, payment_date: date }),
    onSuccess: () => onDone(amt >= due ? `Payment of ${fmt(amt)} recorded — bill ${bill.bill_number} is now fully paid.` : `Payment of ${fmt(amt)} recorded. ${fmt(due - amt)} is still due.`),
  });
  const ok = amt > 0 && !tooMuch && date;

  return (
    <Dialog onClose={onClose} busy={m.isPending} labelledBy="pay-title">
      <form className="space-y-5" onSubmit={e => { e.preventDefault(); if (ok) m.mutate(); }} noValidate>
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-50 text-green-700"><Wallet size={18} /></div>
          <div>
            <h2 id="pay-title" className="text-lg font-semibold text-ink">Record payment</h2>
            <p className="text-sm text-gray-500">Bill {bill.bill_number} · <span className="font-medium text-red-600">{fmt(due)} due</span></p>
          </div>
        </div>

        <div>
          <span className="label">Paid by</span>
          <div className="grid grid-cols-4 gap-2">
            {PAY_MODES.map(({ key, label, icon: I }) => (
              <button key={key} type="button" onClick={() => setMode(key)} aria-pressed={mode === key}
                className={`flex flex-col items-center gap-1 rounded-lg border px-2 py-2.5 text-xs font-medium transition-all ${mode === key ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-500 hover:border-gray-300'}`}>
                <I size={16} /> {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="pay-amount">Amount (₹) *</label>
            <input id="pay-amount" type="number" min={0} step="0.01" className={`input text-lg font-semibold ${tooMuch ? '!border-red-300' : ''}`}
              value={amount} onChange={e => setAmount(e.target.value)} autoFocus />
            {tooMuch
              ? <p className="mt-1 text-xs text-red-600">More than the {fmt(due)} due.</p>
              : amt > 0 && amt < due
                ? <p className="mt-1 text-xs text-amber-700">{fmt(due - amt)} will still be due.</p>
                : amt === due ? <p className="mt-1 text-xs text-green-700">Clears the bill in full.</p> : null}
          </div>
          <div>
            <label className="label" htmlFor="pay-date">Date</label>
            <input id="pay-date" type="date" className="input" max={today} value={date} onChange={e => setDate(e.target.value)} />
          </div>
        </div>
        {mode !== 'cash' && (
          <div>
            <label className="label" htmlFor="pay-ref">{mode === 'upi' ? 'UPI transaction ID' : mode === 'card' ? 'Last 4 digits / approval code' : 'Cheque number'} (optional)</label>
            <input id="pay-ref" className="input" maxLength={100} value={reference} onChange={e => setReference(e.target.value)} />
          </div>
        )}

        {m.error && (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
            <AlertCircle size={16} className="mt-0.5 shrink-0" /> {apiErr(m.error, 'The payment could not be saved. Please try again.')}
          </div>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={m.isPending}><X size={15} /> Cancel</button>
          <button type="submit" className="btn-primary min-w-[10rem]" disabled={!ok || m.isPending}>
            {m.isPending ? <><Loader2 size={15} className="animate-spin" /> Saving…</> : <><Check size={15} /> Save payment</>}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
