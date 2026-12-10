import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Outlet, Link, NavLink, useLocation } from 'react-router-dom';
import { Home, LayoutGrid, Phone, MapPin, Menu, X, Instagram, Facebook, Youtube, ArrowUpRight } from 'lucide-react';
import { useSite, useStoreCategories, splitList } from '../../lib/site';
import { WaIcon, ScrollToTop, usePageMeta } from '../store/ui';
import ChatWidget from '../store/ChatWidget';

const NAV = [
  { label: 'Shop', to: '/collections' },
  { label: 'Occasions', to: '/#occasions' },
  { label: 'Our Craft', to: '/#craft' },
  { label: 'Visit', to: '/#visit' },
];

export default function PublicLayout() {
  const site = useSite();
  const { s, brand, logo, waLink, telHref, phoneDisplay } = site;
  const { pathname } = useLocation();
  const headerRef = useRef(null);
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  usePageMeta();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => { setMenuOpen(false); }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [menuOpen]);

  // Expose the header height as --hdr so pages can offset content under the fixed header.
  useLayoutEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const set = () => document.documentElement.style.setProperty('--hdr', `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, [site.maintenance]);

  if (site.maintenance) return <Maintenance site={site} />;

  const overHero = pathname === '/' && !scrolled && !menuOpen;
  const announcement = s('announcement_text');
  const isProduct = pathname.startsWith('/products/');
  // How far the chat bot launcher must sit above the mobile bottom bar (product page bar is taller).
  useEffect(() => {
    document.documentElement.style.setProperty('--chat-lift', isProduct ? '84px' : '76px');
    return () => document.documentElement.style.removeProperty('--chat-lift');
  }, [isProduct]);
  const enquireHref = waLink(`Hello ${brand}! I'd like to enquire about your collection.`);
  const [brandMain, brandLast] = brand.includes(' ') ? [brand.split(' ').slice(0, -1).join(' '), brand.split(' ').at(-1)] : [brand, ''];

  return (
    <div className="store min-h-screen">
      <ScrollToTop />
      <ChatWidget />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[80] focus:bg-ink focus:px-4 focus:py-2 focus:text-ivory">Skip to content</a>

      {/* ── Header ── */}
      <header ref={headerRef} className="fixed inset-x-0 top-0 z-50">
        {announcement && (
          <div className="bg-ink px-4 py-2 text-center text-[0.66rem] font-medium uppercase tracking-[0.2em] text-ivory/90">
            {announcement}
          </div>
        )}
        <div className={`transition-[background-color,box-shadow,color] duration-500 ease-luxe ${
          overHero ? 'bg-gradient-to-b from-night/60 to-transparent text-ivory' : 'bg-ivory/95 text-ink shadow-[0_1px_0_rgba(11,20,36,0.08)] backdrop-blur-md'
        }`}>
          <div className={`wrap grid grid-cols-[1fr_auto_1fr] items-center transition-[height] duration-500 ${scrolled ? 'h-16' : 'h-16 lg:h-[5.25rem]'}`}>
            {/* Left */}
            <div className="flex items-center">
              <button type="button" onClick={() => setMenuOpen(v => !v)} aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen}
                className="-ml-2 flex h-11 w-11 items-center justify-center lg:hidden">
                {menuOpen ? <X size={22} strokeWidth={1.4} /> : <Menu size={22} strokeWidth={1.4} />}
              </button>
              <nav aria-label="Primary" className="hidden items-center gap-9 lg:flex">
                {NAV.map(item => (
                  <NavLink key={item.label} to={item.to} end
                    className={({ isActive }) => `link-lux ${isActive && !item.to.includes('#') ? 'opacity-100' : 'opacity-80 hover:opacity-100'}`}>
                    {item.label}
                  </NavLink>
                ))}
              </nav>
            </div>

            {/* Centre: logo */}
            <Link to="/" className="flex items-center gap-3" aria-label={`${brand} — home`}>
              <img src={logo} alt="" className={`w-auto transition-all duration-500 ${scrolled ? 'h-9' : 'h-9 lg:h-12'}`} onError={e => { e.currentTarget.style.display = 'none'; }} />
              <span className="flex flex-col leading-none">
                <span className="font-display text-[0.95rem] font-medium uppercase tracking-[0.18em] sm:text-[1.15rem] lg:text-[1.3rem]">{brandMain}</span>
                {brandLast && <span className="mt-1 text-[0.5rem] font-medium uppercase tracking-[0.5em] opacity-70 sm:text-[0.56rem]">{brandLast}</span>}
              </span>
            </Link>

            {/* Right */}
            <div className="flex items-center justify-end gap-2 lg:gap-6">
              <a href={telHref} className="hidden items-center gap-2 text-[0.78rem] tracking-[0.06em] opacity-80 transition-opacity hover:opacity-100 xl:flex">
                <Phone size={14} strokeWidth={1.5} /> {phoneDisplay}
              </a>
              <a href={enquireHref} target="_blank" rel="noopener noreferrer"
                className={`hidden min-h-[2.75rem] items-center gap-2.5 px-5 text-[0.68rem] font-medium uppercase tracking-[0.22em] transition-colors duration-500 lg:inline-flex ${
                  overHero ? 'border border-ivory/50 hover:bg-ivory hover:text-ink' : 'bg-ink text-ivory hover:bg-peacock-deep'}`}>
                <WaIcon size={14} className="text-[#25D366]" /> Enquire
              </a>
              <a href={telHref} aria-label={`Call ${phoneDisplay}`} className="-mr-2 flex h-11 w-11 items-center justify-center lg:hidden">
                <Phone size={19} strokeWidth={1.4} />
              </a>
            </div>
          </div>
        </div>
      </header>

      {menuOpen && <MobileMenu site={site} onClose={() => setMenuOpen(false)} />}

      <main id="main" className={isProduct ? 'pb-24 lg:pb-0' : 'pb-20 lg:pb-0'}>
        <Outlet />
      </main>

      <Footer site={site} />

      {!isProduct && <BottomNav pathname={pathname} enquireHref={enquireHref} telHref={telHref} />}
    </div>
  );
}

/* ───────────────────────── Mobile menu ───────────────────────── */
function MobileMenu({ site, onClose }) {
  const { s, waLink, telHref, phoneDisplay, brand } = site;
  const { data: categories = [] } = useStoreCategories();
  return (
    <div className="fixed inset-0 z-40 bg-ivory pt-[var(--hdr)] lg:hidden animate-fade-in" role="dialog" aria-modal="true" aria-label="Menu">
      <div className="flex h-full flex-col overflow-y-auto px-6 pb-10 pt-6">
        <nav aria-label="Mobile" className="border-b border-hair pb-6">
          {[{ label: 'Home', to: '/' }, ...NAV].map((item, i) => (
            <Link key={item.label} to={item.to} onClick={onClose}
              className="display flex items-center justify-between py-2.5 text-[2.1rem] leading-tight text-ink animate-fade-up"
              style={{ animationDelay: `${60 + i * 50}ms` }}>
              {item.label}
              <ArrowUpRight size={18} strokeWidth={1.2} className="text-stone" />
            </Link>
          ))}
        </nav>
        {categories.length > 0 && (
          <div className="border-b border-hair py-6">
            <p className="eyebrow mb-4 text-peacock">{s('footer_col2_title')}</p>
            <div className="flex flex-wrap gap-2">
              {categories.map(c => (
                <Link key={c.id} to={`/collections?category=${c.id}`} onClick={onClose} className="chip border-hair text-ink">{c.name}</Link>
              ))}
            </div>
          </div>
        )}
        <div className="mt-auto space-y-3 pt-8">
          <a href={waLink(`Hello ${brand}! I'd like to enquire about your collection.`)} target="_blank" rel="noopener noreferrer" className="btn-ink w-full">
            <WaIcon size={15} className="text-[#25D366]" /> {s('cta_wa_button')}
          </a>
          <a href={telHref} className="btn-line w-full"><Phone size={14} /> {phoneDisplay}</a>
          <p className="pt-3 text-center text-xs leading-relaxed text-stone">{s('store_hours')}</p>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── Bottom nav (mobile) ───────────────────────── */
function BottomNav({ pathname, enquireHref, telHref }) {
  const item = active => `flex flex-1 flex-col items-center justify-center gap-1 pt-2 pb-1.5 text-[0.6rem] font-medium uppercase tracking-[0.14em] transition-colors ${active ? 'text-peacock' : 'text-stone'}`;
  return (
    <nav aria-label="Quick actions" className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-hair bg-ivory/95 backdrop-blur-md lg:hidden">
      <div className="flex h-16 items-stretch">
        <Link to="/" className={item(pathname === '/')}><Home size={20} strokeWidth={1.4} />Home</Link>
        <Link to="/collections" className={item(pathname.startsWith('/collections'))}><LayoutGrid size={20} strokeWidth={1.4} />Shop</Link>
        <a href={enquireHref} target="_blank" rel="noopener noreferrer" className="flex flex-1 flex-col items-center justify-end gap-1 pb-1.5 text-[0.6rem] font-medium uppercase tracking-[0.14em] text-ink">
          <span className="-mt-6 flex h-[3.3rem] w-[3.3rem] items-center justify-center rounded-full bg-ink text-[#25D366] shadow-[0_8px_24px_-6px_rgba(11,20,36,0.5)] ring-4 ring-ivory">
            <WaIcon size={23} />
          </span>
          Enquire
        </a>
        <Link to="/#visit" className={item(false)}><MapPin size={20} strokeWidth={1.4} />Visit</Link>
        <a href={telHref} className={item(false)}><Phone size={20} strokeWidth={1.4} />Call</a>
      </div>
    </nav>
  );
}

/* ───────────────────────── Footer ───────────────────────── */
function Footer({ site }) {
  const { s, brand, logo, waLink, telHref, phoneDisplay } = site;
  const { data: categories = [] } = useStoreCategories();
  const services = splitList(s('footer_services', 'Made to Measure,Bespoke Tailoring,Alterations,Occasion Wear'));
  const email = s('contact_email');
  const mapUrl = s('store_map_url');
  const socials = [
    ['Instagram', s('social_instagram'), Instagram],
    ['Facebook', s('social_facebook'), Facebook],
    ['YouTube', s('social_youtube'), Youtube],
  ].filter(([, url]) => url);

  return (
    <footer id="contact" className="bg-night text-ivory/75">
      <div className="wrap grid gap-12 py-16 sm:grid-cols-2 sm:py-20 lg:grid-cols-12 lg:gap-10">
        <div className="sm:col-span-2 lg:col-span-4">
          <Link to="/" className="inline-flex items-center gap-3">
            <img src={logo} alt="" className="h-12 w-auto" onError={e => { e.currentTarget.style.display = 'none'; }} />
            <span className="font-display text-xl uppercase tracking-[0.18em] text-ivory">{brand}</span>
          </Link>
          <p className="display mt-6 max-w-sm text-[1.6rem] italic leading-snug text-ivory/90">{s('footer_tagline', s('brand_tagline'))}</p>
          {socials.length > 0 && (
            <div className="mt-8 flex gap-3">
              {socials.map(([label, url, Icon]) => (
                <a key={label} href={url} target="_blank" rel="noopener noreferrer" aria-label={label}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-ivory/20 transition-colors hover:border-gold hover:text-gold-soft">
                  <Icon size={16} strokeWidth={1.5} />
                </a>
              ))}
            </div>
          )}
        </div>

        <FooterCol title={s('footer_col2_title')} className="lg:col-span-2 lg:col-start-6">
          <li><Link to="/collections" className="transition-colors hover:text-ivory">All pieces</Link></li>
          {categories.slice(0, 7).map(c => (
            <li key={c.id}><Link to={`/collections?category=${c.id}`} className="transition-colors hover:text-ivory">{c.name}</Link></li>
          ))}
        </FooterCol>

        <FooterCol title={s('footer_col3_title')} className="lg:col-span-2">
          {services.map(sv => <li key={sv}>{sv}</li>)}
        </FooterCol>

        <FooterCol title={s('footer_col4_title')} className="sm:col-span-2 lg:col-span-3">
          <li><a href={telHref} className="transition-colors hover:text-ivory">{phoneDisplay}</a></li>
          <li><a href={waLink()} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 transition-colors hover:text-ivory"><WaIcon size={13} className="text-[#25D366]" /> WhatsApp</a></li>
          {email && <li><a href={`mailto:${email}`} className="break-all transition-colors hover:text-ivory">{email}</a></li>}
          {s('contact_address') && <li className="text-[0.82rem] leading-relaxed text-ivory/55">{s('contact_address')}</li>}
          {s('store_hours') && <li className="text-ivory/55">{s('store_hours')}</li>}
          {mapUrl && <li><a href={mapUrl} target="_blank" rel="noopener noreferrer" className="link-lux text-gold-soft">Get directions <ArrowUpRight size={13} /></a></li>}
        </FooterCol>
      </div>
      <div className="border-t border-ivory/10">
        <div className="wrap flex flex-col gap-3 py-6 text-xs tracking-[0.04em] text-ivory/45 sm:flex-row sm:items-center sm:justify-between">
          <span>{s('copyright_text')}</span>
          <Link to="/admin" className="transition-colors hover:text-ivory">Staff Login</Link>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, children, className = '' }) {
  return (
    <div className={className}>
      <h4 className="eyebrow mb-5 text-gold-soft">{title}</h4>
      <ul className="space-y-3 text-[0.9rem]">{children}</ul>
    </div>
  );
}

/* ───────────────────────── Maintenance (Site Content → General) ───────────────────────── */
function Maintenance({ site }) {
  const { s, brand, logo, waLink, telHref, phoneDisplay } = site;
  return (
    <div className="store flex min-h-screen flex-col items-center justify-center bg-night px-6 text-center text-ivory">
      <img src={logo} alt="" className="mb-8 h-20 w-auto" />
      <p className="eyebrow mb-4 text-gold-soft">{brand}</p>
      <h1 className="display text-5xl sm:text-6xl">We'll be back <em className="italic text-peacock-plume">shortly</em></h1>
      <p className="mt-5 max-w-md text-ivory/65">Our website is being refreshed. The studio is open — reach us any time.</p>
      <div className="mt-10 flex flex-wrap justify-center gap-3">
        <a href={waLink()} className="btn-ivory"><WaIcon size={15} className="text-[#1DA851]" /> WhatsApp</a>
        <a href={telHref} className="btn-ghost"><Phone size={14} /> {phoneDisplay}</a>
      </div>
      {s('store_hours') && <p className="mt-6 text-xs text-ivory/40">{s('store_hours')}</p>}
    </div>
  );
}
