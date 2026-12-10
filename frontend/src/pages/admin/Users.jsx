import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { usersApi, rolesApi } from '../../api/client';
import { Plus, Trash2, ToggleLeft, ToggleRight, Shield, ChevronDown, ChevronUp, Pencil, ShieldOff, X, Users as UsersIcon } from 'lucide-react';
import { format } from 'date-fns';

const MODULES = [
  { key: 'dashboard',    label: 'Dashboard' },
  { key: 'sales',        label: 'Sales' },
  { key: 'crm',          label: 'CRM / Leads' },
  { key: 'products',     label: 'Catalogue / Products' },
  { key: 'purchases',    label: 'Purchases' },
  { key: 'categories',   label: 'Categories' },
  { key: 'site_content', label: 'Site Content' },
  { key: 'reports',      label: 'Reports' },
  { key: 'audit',        label: 'Audit Log' },
  { key: 'users',        label: 'User Management' },
];

const useRoles = () => useQuery({
  queryKey: ['roles'],
  queryFn:  () => rolesApi.list().then(r => r.data.data ?? r.data),
});

const errorText = (err, fallback) => {
  const d = err?.response?.data;
  const first = d?.errors && Object.values(d.errors)[0]?.[0];
  return first || d?.message || fallback;
};

export default function Users() {
  const [showForm,        setShowForm]        = useState(false);
  const [editUser,        setEditUser]        = useState(null);
  const [showPermissions, setShowPermissions] = useState(false);
  const qc = useQueryClient();

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['users'],
    queryFn:  () => usersApi.list().then(r => r.data.data ?? r.data),
  });

  const toggleMutation = useMutation({
    mutationFn: id => usersApi.toggle(id),
    onSuccess:  ()  => qc.invalidateQueries({ queryKey: ['users'] }),
  });

  const removeMutation = useMutation({
    mutationFn: id => usersApi.remove(id),
    onSuccess:  ()  => { qc.invalidateQueries({ queryKey: ['users'] }); qc.invalidateQueries({ queryKey: ['roles'] }); },
  });

  const reset2faMutation = useMutation({
    mutationFn: id => usersApi.resetTwoFactor(id),
    onSuccess:  res => { qc.invalidateQueries({ queryKey: ['users'] }); window.alert(res.data?.message ?? 'Authenticator reset.'); },
    onError:    err => window.alert(err.response?.data?.message ?? 'Could not reset the authenticator.'),
  });

  function confirmReset2fa(u) {
    if (window.confirm(`Reset the authenticator app for "${u.name}"?

Use this if they lost or changed their phone. They will be signed out and asked to scan a new QR code at their next login.`)) {
      reset2faMutation.mutate(u.id);
    }
  }

  function confirmRemove(u) {
    if (window.confirm(`Delete user "${u.name}"? This cannot be undone.`)) {
      removeMutation.mutate(u.id);
    }
  }

  const actions = u => (
    <div className="flex items-center justify-end gap-1">
      <IconButton onClick={() => setEditUser(u)} title="Edit user" hover="hover:text-blue-600">
        <Pencil size={15} />
      </IconButton>
      {u.two_factor_enabled && (
        <IconButton onClick={() => confirmReset2fa(u)} title="Reset authenticator app (lost phone)" hover="hover:text-amber-600">
          <ShieldOff size={15} />
        </IconButton>
      )}
      <IconButton onClick={() => toggleMutation.mutate(u.id)} title={u.is_active ? 'Deactivate' : 'Activate'} hover="hover:text-blue-600">
        {u.is_active ? <ToggleRight size={20} className="text-green-500" /> : <ToggleLeft size={20} />}
      </IconButton>
      <IconButton onClick={() => confirmRemove(u)} title="Delete user" hover="hover:text-red-500">
        <Trash2 size={15} />
      </IconButton>
    </div>
  );

  const roleBadge = u => <span className="badge whitespace-nowrap bg-blue-50 text-blue-700">{u.role?.display_name ?? u.role_label ?? '—'}</span>;
  const statusBadge = u => (
    <span className={`badge ${u.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
      {u.is_active ? 'Active' : 'Inactive'}
    </span>
  );
  const twoFaTitle = u => (u.two_factor_enabled ? 'Authenticator app set up' : 'Will be asked to set up the authenticator app at next login');
  const twoFaClass = u => (u.two_factor_enabled ? 'bg-green-100 text-green-700' : 'bg-amber-50 text-amber-700');
  const lastLogin = u => (u.last_login_at ? format(new Date(u.last_login_at), 'd MMM yy, HH:mm') : 'Never');

  return (
    <div className="space-y-5 p-4 md:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold">Users &amp; Access</h1>
          <p className="mt-0.5 text-sm text-gray-500">Add staff, choose their role and decide which modules each role can open.</p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <button onClick={() => setShowPermissions(p => !p)} aria-expanded={showPermissions}
            className="btn-secondary flex items-center justify-center gap-2 whitespace-nowrap">
            <Shield size={15} />
            Roles
            {showPermissions ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>
          <button onClick={() => setShowForm(true)} className="btn-primary flex items-center justify-center gap-2 whitespace-nowrap">
            <Plus size={15} /> New user
          </button>
        </div>
      </div>

      {/* ── Roles & permissions ── */}
      {showPermissions && <RolePermissionsPanel />}

      {/* ── Users: cards on phones ── */}
      <div className="space-y-3 md:hidden">
        {isLoading && <div className="card py-8 text-center text-sm text-gray-400">Loading users…</div>}
        {!isLoading && users.length === 0 && <div className="card py-8 text-center text-sm text-gray-400">No users yet</div>}
        {users.map(u => (
          <div key={u.id} className="card space-y-3 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-medium">{u.name}</p>
                <p className="truncate text-xs text-gray-500">{u.email}</p>
              </div>
              {statusBadge(u)}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {roleBadge(u)}
              <span className={`badge whitespace-nowrap ${twoFaClass(u)}`} title={twoFaTitle(u)}>
                2-step {u.two_factor_enabled ? 'on' : 'pending'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-gray-100 pt-2">
              <span className="text-xs text-gray-400">Last login: {lastLogin(u)}</span>
              {actions(u)}
            </div>
          </div>
        ))}
      </div>

      {/* ── Users: table from tablet up ── */}
      <div className="card hidden overflow-hidden p-0 md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-gray-200 bg-gray-50">
              <tr className="text-left">
                {['Name', 'Role', 'Status', '2-Step', 'Last login', ''].map(h => (
                  <th key={h} className="whitespace-nowrap px-4 py-3 text-xs font-medium uppercase tracking-wide text-gray-500">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {users.map(u => (
                <tr key={u.id} className="align-middle hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <p className="font-medium">{u.name}</p>
                    <p className="text-xs text-gray-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-3">{roleBadge(u)}</td>
                  <td className="px-4 py-3">{statusBadge(u)}</td>
                  <td className="px-4 py-3">
                    <span className={`badge ${twoFaClass(u)}`} title={twoFaTitle(u)}>{u.two_factor_enabled ? 'On' : 'Pending'}</span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-gray-500">{lastLogin(u)}</td>
                  <td className="px-4 py-3">{actions(u)}</td>
                </tr>
              ))}
              {isLoading && (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-gray-400">Loading users…</td></tr>
              )}
              {!isLoading && users.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-sm text-gray-400">No users yet</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showForm && (
        <NewUserModal
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); qc.invalidateQueries({ queryKey: ['users'] }); qc.invalidateQueries({ queryKey: ['roles'] }); }}
        />
      )}

      {editUser && (
        <EditUserModal
          user={editUser}
          onClose={() => setEditUser(null)}
          onSaved={() => { setEditUser(null); qc.invalidateQueries({ queryKey: ['users'] }); qc.invalidateQueries({ queryKey: ['roles'] }); }}
        />
      )}
    </div>
  );
}

function IconButton({ onClick, title, hover, children }) {
  return (
    <button type="button" onClick={onClick} title={title} aria-label={title}
      className={`flex h-8 w-8 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-gray-100 ${hover}`}>
      {children}
    </button>
  );
}

// ── Module checkbox grid (shared by role cards and the new-role form) ─────────

function ModuleGrid({ selected, onToggle }) {
  return (
    <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {MODULES.map(mod => {
        const on = selected.has(mod.key);
        return (
          <label key={mod.key}
            className={`flex min-h-[2.5rem] cursor-pointer select-none items-center gap-2.5 rounded-lg border px-3 py-2 text-sm transition-colors ${
              on ? 'border-blue-300 bg-blue-50 text-blue-800' : 'border-gray-200 text-gray-500 hover:border-gray-300'
            }`}>
            <input type="checkbox" className="sr-only" checked={on} onChange={() => onToggle(mod.key)} />
            <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border ${on ? 'border-blue-500 bg-blue-500' : 'border-gray-300 bg-white'}`}>
              {on && (
                <svg viewBox="0 0 10 8" fill="none" className="h-2.5 w-2.5">
                  <path d="M1 4l3 3 5-6" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </span>
            <span className="leading-tight">{mod.label}</span>
          </label>
        );
      })}
    </div>
  );
}

const permSet = role => {
  const perms = role.permissions ?? [];
  return new Set(Array.isArray(perms) ? perms : Object.keys(perms).filter(k => perms[k]));
};

// ── Roles & permissions panel ─────────────────────────────────────────────────

function RolePermissionsPanel() {
  const qc = useQueryClient();
  const { data: roles = [], isLoading } = useRoles();
  const [creating, setCreating] = useState(false);
  const [drafts, setDrafts]     = useState({});   // { roleId: Set<module> }
  const [savingId, setSavingId] = useState(null);
  const [message, setMessage]   = useState(null); // { type, text }

  const saveMutation = useMutation({
    mutationFn: ({ id, permissions }) => rolesApi.updatePermissions(id, permissions),
    onMutate:   ({ id }) => setSavingId(id),
    onSuccess:  (_, { id }) => {
      setDrafts(d => { const n = { ...d }; delete n[id]; return n; });
      setMessage({ type: 'ok', text: 'Permissions saved.' });
      qc.invalidateQueries({ queryKey: ['roles'] });
    },
    onError:    err => setMessage({ type: 'error', text: errorText(err, 'Could not save permissions.') }),
    onSettled:  () => setSavingId(null),
  });

  const deleteMutation = useMutation({
    mutationFn: id => rolesApi.remove(id),
    onSuccess:  () => { setMessage({ type: 'ok', text: 'Role deleted.' }); qc.invalidateQueries({ queryKey: ['roles'] }); },
    onError:    err => setMessage({ type: 'error', text: errorText(err, 'Could not delete the role.') }),
  });

  const getPerms = role => drafts[role.id] ?? permSet(role);

  function toggle(role, key) {
    const next = new Set(getPerms(role));
    if (next.has(key)) next.delete(key); else next.add(key);
    setDrafts(d => ({ ...d, [role.id]: next }));
  }

  function toggleAll(role) {
    // Only module keys change; other permission keys (e.g. view_cost_price) are kept.
    const next = new Set(getPerms(role));
    const allOn = MODULES.every(m => next.has(m.key));
    MODULES.forEach(m => (allOn ? next.delete(m.key) : next.add(m.key)));
    setDrafts(d => ({ ...d, [role.id]: next }));
  }

  function discard(role) {
    setDrafts(d => { const n = { ...d }; delete n[role.id]; return n; });
  }

  function confirmDelete(role) {
    if (window.confirm(`Delete the role "${role.display_name}"?`)) deleteMutation.mutate(role.id);
  }

  const editable = roles.filter(r => r.name !== 'super_admin');

  return (
    <section className="card space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold"><Shield size={16} className="text-blue-500" /> Roles &amp; module permissions</h2>
          <p className="mt-1 text-xs text-gray-500">Choose which modules each role can open. <span className="font-medium text-gray-700">Super Admin</span> always has full access.</p>
        </div>
        {!creating && (
          <button onClick={() => { setCreating(true); setMessage(null); }} className="btn-primary flex shrink-0 items-center justify-center gap-2 text-sm">
            <Plus size={15} /> New role
          </button>
        )}
      </div>

      {message && (
        <p className={`flex items-start justify-between gap-3 rounded-lg border px-3 py-2 text-sm ${message.type === 'ok' ? 'border-green-200 bg-green-50 text-green-700' : 'border-red-200 bg-red-50 text-red-600'}`}>
          {message.text}
          <button onClick={() => setMessage(null)} aria-label="Dismiss" className="shrink-0 opacity-60 hover:opacity-100"><X size={14} /></button>
        </p>
      )}

      {creating && (
        <NewRoleForm
          onCancel={() => setCreating(false)}
          onCreated={role => { setCreating(false); setMessage({ type: 'ok', text: `Role "${role.display_name}" created. You can now give it to a user.` }); }}
        />
      )}

      {isLoading ? (
        <p className="py-6 text-center text-sm text-gray-400">Loading roles…</p>
      ) : editable.length === 0 ? (
        <p className="py-6 text-center text-sm text-gray-400">No roles yet. Create one with “New role”.</p>
      ) : (
        <div className="space-y-4">
          {editable.map(role => {
            const perms   = getPerms(role);
            const isDirty = drafts[role.id] !== undefined;
            const allOn   = MODULES.every(m => perms.has(m.key));
            const count   = role.users_count ?? 0;
            const granted = MODULES.filter(m => perms.has(m.key)).length;

            return (
              <div key={role.id} className={`space-y-3 rounded-lg border p-4 ${isDirty ? 'border-blue-200 bg-blue-50/30' : 'border-gray-200'}`}>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{role.display_name}</p>
                    <p className="flex items-center gap-1.5 text-xs text-gray-500">
                      <UsersIcon size={12} /> {count} {count === 1 ? 'user' : 'users'} · {granted} of {MODULES.length} modules
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button onClick={() => toggleAll(role)} className="rounded-md px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50">
                      {allOn ? 'Remove all' : 'Grant all'}
                    </button>
                    {count === 0 && !isDirty && (
                      <button onClick={() => confirmDelete(role)} disabled={deleteMutation.isPending}
                        className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-red-500 hover:bg-red-50">
                        <Trash2 size={12} /> Delete
                      </button>
                    )}
                  </div>
                </div>

                <ModuleGrid selected={perms} onToggle={key => toggle(role, key)} />

                {isDirty && (
                  <div className="flex flex-col-reverse gap-2 border-t border-blue-100 pt-3 sm:flex-row sm:justify-end">
                    <button onClick={() => discard(role)} className="btn-secondary text-sm">Cancel</button>
                    <button onClick={() => saveMutation.mutate({ id: role.id, permissions: [...perms] })}
                      disabled={savingId === role.id} className="btn-primary text-sm">
                      {savingId === role.id ? 'Saving…' : 'Save changes'}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function NewRoleForm({ onCancel, onCreated }) {
  const qc = useQueryClient();
  const [name, setName]   = useState('');
  const [perms, setPerms] = useState(() => new Set(['dashboard']));
  const [error, setError] = useState('');
  const allOn = MODULES.every(m => perms.has(m.key));

  const mutation = useMutation({
    mutationFn: () => rolesApi.create({ display_name: name.trim(), permissions: [...perms] }),
    onSuccess:  res => { qc.invalidateQueries({ queryKey: ['roles'] }); onCreated(res.data); },
    onError:    err => setError(errorText(err, 'Could not create the role.')),
  });

  function toggle(key) {
    setPerms(p => { const n = new Set(p); if (n.has(key)) n.delete(key); else n.add(key); return n; });
  }

  function submit(e) {
    e.preventDefault();
    if (!name.trim()) { setError('Please enter a role name.'); return; }
    setError('');
    mutation.mutate();
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-lg border border-blue-200 bg-blue-50/40 p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold">New role</p>
        <button type="button" onClick={onCancel} aria-label="Close" className="text-gray-400 hover:text-gray-600"><X size={16} /></button>
      </div>

      {error && <p className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

      <div className="max-w-sm">
        <label className="label" htmlFor="new-role-name">Role name *</label>
        <input id="new-role-name" className="input" value={name} onChange={e => setName(e.target.value)}
          placeholder="e.g. Store Manager" maxLength={100} autoFocus />
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-gray-700">Modules this role can open</p>
          <button type="button" className="text-xs font-medium text-blue-600 hover:underline"
            onClick={() => setPerms(allOn ? new Set() : new Set(MODULES.map(m => m.key)))}>
            {allOn ? 'Remove all' : 'Grant all'}
          </button>
        </div>
        <ModuleGrid selected={perms} onToggle={toggle} />
      </div>

      <div className="flex flex-col-reverse gap-2 border-t border-blue-100 pt-3 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} className="btn-secondary text-sm">Cancel</button>
        <button type="submit" disabled={mutation.isPending} className="btn-primary text-sm">
          {mutation.isPending ? 'Creating…' : 'Create role'}
        </button>
      </div>
    </form>
  );
}

// ── Modal shell (portalled so the admin page animation can't break `fixed`) ───

function Modal({ title, subtitle, onClose, footer, children }) {
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-md flex-col rounded-t-2xl bg-white shadow-xl sm:rounded-xl">
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold">{title}</h2>
            {subtitle && <p className="truncate text-xs text-gray-500">{subtitle}</p>}
          </div>
          <button onClick={onClose} aria-label="Close" className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">{children}</div>
        <div className="flex flex-col-reverse gap-2 border-t border-gray-100 px-5 py-3 sm:flex-row sm:justify-end">{footer}</div>
      </div>
    </div>,
    document.body,
  );
}

function RoleSelect({ value, onChange }) {
  const { data: roles = [] } = useRoles();
  return (
    <select className="input" value={value} onChange={e => onChange(e.target.value)} required>
      <option value="">— Select role —</option>
      {roles.map(r => <option key={r.id} value={r.id}>{r.display_name}</option>)}
    </select>
  );
}

// ── Edit User Modal ───────────────────────────────────────────────────────────

function EditUserModal({ user, onClose, onSaved }) {
  const [form, setForm] = useState({
    name:     user.name     ?? '',
    phone:    user.phone    ?? '',
    role_id:  user.role?.id ?? '',
    password: '',
  });
  const [error, setError] = useState('');

  const mutation = useMutation({
    mutationFn: d => usersApi.update(user.id, d),
    onSuccess:  onSaved,
    onError:    err => setError(errorText(err, 'Failed to update user.')),
  });

  const set = (f, v) => setForm(p => ({ ...p, [f]: v }));

  function submit() {
    const payload = { name: form.name, phone: form.phone, role_id: form.role_id };
    if (form.password.trim()) payload.password = form.password;
    mutation.mutate(payload);
  }

  return (
    <Modal title={`Edit user — ${user.name}`} subtitle={user.email} onClose={onClose}
      footer={<>
        <button onClick={onClose} className="btn-secondary">Cancel</button>
        <button onClick={submit} disabled={mutation.isPending} className="btn-primary">
          {mutation.isPending ? 'Saving…' : 'Save'}
        </button>
      </>}>
      {error && <p className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}
      <div>
        <label className="label">Full name *</label>
        <input className="input" value={form.name} onChange={e => set('name', e.target.value)} required />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">Phone</label>
          <input className="input" value={form.phone} onChange={e => set('phone', e.target.value)} />
        </div>
        <div>
          <label className="label">Role *</label>
          <RoleSelect value={form.role_id} onChange={v => set('role_id', v)} />
        </div>
      </div>
      <div>
        <label className="label">New password <span className="font-normal text-gray-400">(leave blank to keep current)</span></label>
        <input className="input" type="password" value={form.password} onChange={e => set('password', e.target.value)} placeholder="••••••••" autoComplete="new-password" />
      </div>
    </Modal>
  );
}

// ── New User Modal ────────────────────────────────────────────────────────────

function NewUserModal({ onClose, onSaved }) {
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', role_id: '' });
  const [error, setError] = useState('');

  const mutation = useMutation({
    mutationFn: d => usersApi.create(d),
    onSuccess:  onSaved,
    onError:    err => setError(errorText(err, 'Failed to create user.')),
  });

  const set = (f, v) => setForm(p => ({ ...p, [f]: v }));

  return (
    <Modal title="New user" onClose={onClose}
      footer={<>
        <button onClick={onClose} className="btn-secondary">Cancel</button>
        <button onClick={() => mutation.mutate(form)} disabled={mutation.isPending} className="btn-primary">
          {mutation.isPending ? 'Saving…' : 'Save'}
        </button>
      </>}>
      {error && <p className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}
      <div>
        <label className="label">Full name *</label>
        <input className="input" value={form.name} onChange={e => set('name', e.target.value)} required />
      </div>
      <div>
        <label className="label">Email *</label>
        <input className="input" type="email" value={form.email} onChange={e => set('email', e.target.value)} required />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">Phone</label>
          <input className="input" value={form.phone} onChange={e => set('phone', e.target.value)} />
        </div>
        <div>
          <label className="label">Role *</label>
          <RoleSelect value={form.role_id} onChange={v => set('role_id', v)} />
        </div>
      </div>
      <div>
        <label className="label">Password *</label>
        <input className="input" type="password" value={form.password} onChange={e => set('password', e.target.value)} required autoComplete="new-password" />
      </div>
    </Modal>
  );
}
