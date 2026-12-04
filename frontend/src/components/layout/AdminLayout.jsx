import { useState } from 'react';
import { Outlet, NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../store/authStore';
import { modificationRequestsApi } from '../../api/client';
import { useSite } from '../../lib/site';
import {
  LayoutDashboard, Package, ShoppingCart, Users, FileText, BarChart2, Shield, LogOut,
  Store, ClipboardList, Menu, X, Globe, ExternalLink, ShieldCheck, AlertTriangle,
} from 'lucide-react';
import clsx from 'clsx';

const SECTIONS = [
  { title: 'Overview', items: [
    { to: '/admin',              label: 'Dashboard',    icon: LayoutDashboard, end: true, module: 'dashboard' },
  ] },
  { title: 'Atelier', items: [
    { to: '/admin/products',     label: 'Catalogue',    icon: Package,       module: 'products' },
    { to: '/admin/categories',   label: 'Categories',   icon: Store,         module: 'categories' },
    { to: '/admin/site-content', label: 'Site Content', icon: Globe,         module: 'site_content' },
  ] },
  { title: 'Business', items: [
    { to: '/admin/sales',        label: 'Sales',        icon: ShoppingCart,  module: 'sales' },
    { to: '/admin/crm',          label: 'Clients',      icon: Users,         module: 'crm' },
    { to: '/admin/purchases',    label: 'Purchases',    icon: ClipboardList, module: 'purchases' },
    { to: '/admin/reports',      label: 'Reports',      icon: BarChart2,     module: 'reports' },
  ] },
  { title: 'Settings', items: [
    { to: '/admin/users',        label: 'Users & Access', icon: FileText,    module: 'users' },
    { to: '/admin/audit',        label: 'Audit Log',    icon: Shield,        module: 'audit' },
  ] },
];

// Bottom nav shows only the 4 most-used items on mobile
const bottomNav = [
  { to: '/admin',           label: 'Home',      icon: LayoutDashboard, end: true, module: 'dashboard' },
  { to: '/admin/sales',     label: 'Sales',     icon: ShoppingCart,               module: 'sales' },
  { to: '/admin/products',  label: 'Catalogue', icon: Package,                    module: 'products' },
  { to: '/admin/crm',       label: 'Clients',   icon: Users,                      module: 'crm' },
];

const initials = name => String(name ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || 'A';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

export default function AdminLayout() {
  const { user, logout, hasPermission } = useAuthStore();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { brand, logo } = useSite();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isAdmin = user?.role === 'super_admin' || hasPermission('users');
  const { data: pendingModsData } = useQuery({
    queryKey: ['mod-requests-pending-count'],
    queryFn:  () => modificationRequestsApi.list({ status: 'pending' }).then(r => r.data?.total ?? 0),
    enabled:  isAdmin,
    refetchInterval: 60000,
  });
  const pendingModCount = pendingModsData ?? 0;

  async function handleLogout() {
    await logout();
    navigate('/admin/login');
  }

  const firstName = String(user?.name ?? '').split(' ')[0];

  return (
    <div className="admin flex h-screen overflow-hidden">

      {sidebarOpen && (
        <div className="fixed inset-0 bg-night/60 backdrop-blur-sm z-40 md:hidden animate-fade-in" onClick={() => setSidebarOpen(false)} />
      )}

      {/* ── Sidebar ── */}
      <aside className={clsx(
        'fixed inset-y-0 left-0 z-50 w-64 bg-night text-ivory flex flex-col shrink-0 transition-transform duration-500 ease-luxe',
        'md:relative md:translate-x-0',
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      )}>
        {/* subtle peacock glow */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-24 -left-20 h-64 w-64 rounded-full bg-peacock/20 blur-3xl" />
          <div className="absolute bottom-0 right-0 h-48 w-48 rounded-full bg-gold/10 blur-3xl" />
        </div>

        <div className="relative px-6 pt-7 pb-6 flex items-start justify-between">
          <Link to="/admin" onClick={() => setSidebarOpen(false)} className="flex items-center gap-3 min-w-0">
            <img src={logo} alt="" className="h-10 w-10 rounded-full object-cover bg-white/10 ring-1 ring-gold/40" onError={e => { e.currentTarget.style.display = 'none'; }} />
            <div className="min-w-0">
              <p className="font-display text-[1.3rem] leading-[1.05] text-ivory line-clamp-2">{brand}</p>
              <p className="eyebrow text-gold-soft/80 mt-1 !text-[0.58rem]">Atelier Admin</p>
            </div>
          </Link>
          <button onClick={() => setSidebarOpen(false)} className="md:hidden text-ivory/50 hover:text-ivory p-1">
            <X size={18} />
          </button>
        </div>

        <div className="relative mx-6 h-px bg-gradient-to-r from-gold/50 via-gold/20 to-transparent" />

        <nav className="relative flex-1 py-4 overflow-y-auto scrollbar-none">
          {SECTIONS.map(section => {
            const items = section.items.filter(({ module }) => hasPermission(module));
            if (!items.length) return null;
            return (
              <div key={section.title} className="mb-4">
                <p className="px-6 mb-1.5 text-[0.58rem] uppercase tracking-[0.24em] text-ivory/35">{section.title}</p>
                {items.map(({ to, label, icon: Icon, end }) => (
                  <NavLink
                    key={to} to={to} end={end}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) => clsx(
                      'group relative flex items-center gap-3 mx-3 px-3 py-2.5 rounded-lg text-[0.86rem] transition-all duration-300 ease-luxe',
                      isActive
                        ? 'bg-white/[0.07] text-ivory'
                        : 'text-ivory/55 hover:text-ivory hover:bg-white/[0.04]'
                    )}
                  >
                    {({ isActive }) => (
                      <>
                        <span className={clsx(
                          'absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[2px] rounded-full bg-gold transition-all duration-300',
                          isActive ? 'opacity-100' : 'opacity-0'
                        )} />
                        <Icon size={16} strokeWidth={1.6} className={isActive ? 'text-gold' : 'text-ivory/45 group-hover:text-ivory/80'} />
                        <span className="flex-1">{label}</span>
                        {to === '/admin/sales' && isAdmin && pendingModCount > 0 && (
                          <span className="bg-gold text-night text-[10px] font-semibold min-w-[18px] h-[18px] rounded-full flex items-center justify-center px-1">
                            {pendingModCount > 9 ? '9+' : pendingModCount}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            );
          })}
        </nav>

        <div className="relative p-4 border-t border-white/10">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-full bg-gradient-to-br from-gold to-brand-700 text-night text-xs font-semibold flex items-center justify-center shrink-0">
              {initials(user?.name)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm text-ivory truncate">{user?.name}</p>
              <p className="text-[0.68rem] text-ivory/45 truncate">{user?.role_label}</p>
            </div>
            <Link to="/admin/security" title="Sign-in security" aria-label="Sign-in security" onClick={() => setSidebarOpen(false)}
              className="p-2 rounded-md text-ivory/45 hover:text-ivory hover:bg-white/10 transition-colors">
              <ShieldCheck size={15} />
            </Link>
            <button onClick={handleLogout} title="Sign out"
              className="p-2 rounded-md text-ivory/45 hover:text-ivory hover:bg-white/10 transition-colors">
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      {/* ── Main area ── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

        {/* Top bar */}
        <header className="flex items-center justify-between gap-3 px-4 md:px-8 h-16 bg-ivory/85 backdrop-blur border-b border-hair shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setSidebarOpen(true)} className="md:hidden text-ink p-1 -ml-1">
              <Menu size={22} strokeWidth={1.6} />
            </button>
            <div className="min-w-0">
              <p className="hidden sm:block eyebrow text-stone">{greeting()}{firstName ? `, ${firstName}` : ''}</p>
              <p className="sm:hidden font-display text-lg text-ink truncate">{brand}</p>
              <p className="hidden sm:block text-xs text-gray-400 mt-0.5">
                {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
            </div>
          </div>
          <a href="/" target="_blank" rel="noreferrer"
            className="inline-flex items-center gap-2 h-9 px-3 sm:px-4 rounded-full border border-hair bg-white text-[0.68rem] uppercase tracking-[0.16em] text-ink hover:border-ink/30 transition-colors">
            <ExternalLink size={13} /> <span className="hidden sm:inline">View website</span>
          </a>
        </header>

        {/* Page content — scrollable */}
        <main className="flex-1 overflow-auto pb-24 md:pb-6">
          <div key={pathname} className="admin-enter max-w-[1400px] mx-auto">
            {user?.two_factor?.enabled && user.two_factor.recovery_codes_left <= 2 && pathname !== '/admin/security' && (
              <Link to="/admin/security" className="m-4 md:mx-6 mb-0 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800 hover:bg-amber-100">
                <AlertTriangle size={15} className="shrink-0" />
                Only {user.two_factor.recovery_codes_left} recovery code{user.two_factor.recovery_codes_left === 1 ? '' : 's'} left for your sign-in — make new ones.
              </Link>
            )}
            <Outlet />
          </div>
        </main>
      </div>

      {/* ── Mobile bottom nav ── */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 md:hidden bg-night/95 backdrop-blur border-t border-white/10 flex"
           style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        {bottomNav.filter(({ module }) => hasPermission(module)).map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end}
            className={({ isActive }) => clsx(
              'flex-1 flex flex-col items-center justify-center gap-1 py-3 text-[0.6rem] uppercase tracking-[0.14em] transition-colors',
              isActive ? 'text-gold' : 'text-ivory/45 hover:text-ivory/80'
            )}>
            <Icon size={19} strokeWidth={1.6} />
            {label}
          </NavLink>
        ))}
        <button onClick={() => setSidebarOpen(true)}
          className="flex-1 flex flex-col items-center justify-center gap-1 py-3 text-[0.6rem] uppercase tracking-[0.14em] text-ivory/45 hover:text-ivory/80 transition-colors">
          <Menu size={19} strokeWidth={1.6} />
          More
        </button>
      </nav>
    </div>
  );
}
