import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useSite, splitAccent, formatPrice, storageUrl } from '../../lib/site';

export function WaIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
    </svg>
  );
}

/**
 * Image with a soft fade-in once loaded. When `src` is empty (nothing uploaded in the admin yet)
 * or fails to load, a quiet branded placeholder is shown instead of a broken image.
 */
export function Img({ src, alt = '', className = '', imgClassName = '', priority = false, label }) {
  const [state, setState] = useState('loading');
  const ref = useRef(null);

  useEffect(() => {
    setState('loading');
    // Cached images can finish before React attaches onLoad.
    if (ref.current?.complete && ref.current.naturalWidth) setState('loaded');
  }, [src]);

  const pos = /\b(absolute|fixed)\b/.test(className) ? '' : 'relative';

  if (!src || state === 'error') {
    return (
      <div className={`${pos} flex items-end overflow-hidden bg-gradient-to-br from-sand via-ivory-deep to-sand ${className}`} aria-hidden={!label}>
        <svg className="absolute -right-8 -top-8 h-40 w-40 text-peacock/[0.07]" viewBox="0 0 100 100" fill="currentColor" aria-hidden="true">
          <path d="M50 5c8 14 22 20 22 38a22 22 0 1 1-44 0C28 25 42 19 50 5Z" />
        </svg>
        {label && <span className="display relative p-5 text-2xl italic text-ink/30 sm:text-3xl">{label}</span>}
      </div>
    );
  }

  return (
    <div className={`${pos} overflow-hidden bg-sand ${className}`}>
      <img
        ref={ref}
        src={src}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        fetchpriority={priority ? 'high' : 'auto'}
        decoding="async"
        onLoad={() => setState('loaded')}
        onError={() => setState('error')}
        className={`img-fade absolute inset-0 h-full w-full object-cover ${state === 'loaded' ? 'is-loaded' : ''} ${imgClassName}`}
      />
    </div>
  );
}

/** Adds `.is-visible` to `.reveal` children of the returned ref as they scroll into view. */
export function useReveal(deps = []) {
  const ref = useRef(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const els = root.querySelectorAll('.reveal:not(.is-visible)');
    if (!('IntersectionObserver' in window)) {
      els.forEach(el => el.classList.add('is-visible'));
      return;
    }
    const obs = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add('is-visible'); obs.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    els.forEach(el => obs.observe(el));
    return () => obs.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

export function AccentTitle({ text, accent, className = '', as: Tag = 'h2', accentClass = 'text-peacock' }) {
  const [main, last] = accent !== undefined ? [text, accent] : splitAccent(text);
  return (
    <Tag className={className}>
      {main}{last ? ' ' : ''}{last && <em className={`italic ${accentClass}`}>{last}</em>}
    </Tag>
  );
}

export function SectionHead({ eyebrow, title, action, tone = 'light', align = 'left', className = '' }) {
  const dark = tone === 'dark';
  return (
    <div className={`reveal mb-10 flex flex-col gap-5 sm:mb-14 ${align === 'center' ? 'items-center text-center' : 'sm:flex-row sm:items-end sm:justify-between'} ${className}`}>
      <div className={align === 'center' ? 'max-w-2xl' : 'max-w-3xl'}>
        {eyebrow && (
          <p className={`eyebrow mb-4 flex items-center gap-3 ${align === 'center' ? 'justify-center' : ''} ${dark ? 'text-gold-soft' : 'text-peacock'}`}>
            <span className="gold-rule" />{eyebrow}
          </p>
        )}
        {title && <AccentTitle text={title} className={`h-section ${dark ? 'text-ivory' : 'text-ink'}`} accentClass={dark ? 'text-peacock-plume' : 'text-peacock'} />}
      </div>
      {action}
    </div>
  );
}

const occasionLabel = o => (o ? o.replace(/-/g, ' ') : '');

export function ProductCard({ product, index = 0, className = '' }) {
  const { waLink } = useSite();
  const images = product.images ?? [];
  const primary = storageUrl(product.primary_image?.path ?? images[0]?.path);
  const secondary = storageUrl(images.find(i => i.path !== (product.primary_image?.path ?? images[0]?.path))?.path);
  const href = `/products/${product.slug || product.id}`;
  const price = formatPrice(product.min_price);
  const enquire = waLink(`Hello! I'd like to know more about the ${product.name}.\n${window.location.origin}${href}`);

  return (
    <article className={`reveal group relative ${className}`} style={{ transitionDelay: `${(index % 4) * 80}ms` }}>
      <Link to={href} className="block" aria-label={product.name}>
        <div className="relative aspect-[3/4] overflow-hidden bg-sand">
          <Img src={primary} alt={product.name} className="absolute inset-0" imgClassName="origin-top object-top transition-transform duration-[1.4s] ease-luxe group-hover:scale-[1.04]" label={product.name} />
          {secondary && (
            <Img src={secondary} alt="" imgClassName="object-top" className="absolute inset-0 hidden opacity-0 transition-opacity duration-700 ease-luxe group-hover:opacity-100 md:block" />
          )}
          {product.occasion && (
            <span className="absolute left-3 top-3 bg-ivory/90 px-2.5 py-1 text-[0.6rem] font-medium uppercase tracking-[0.18em] text-ink backdrop-blur-sm">
              {occasionLabel(product.occasion)}
            </span>
          )}
        </div>
      </Link>
      <a
        href={enquire}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Enquire about ${product.name} on WhatsApp`}
        className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-ivory/90 text-[#1DA851] shadow-sm backdrop-blur-sm transition-all duration-300 hover:scale-110 hover:bg-white md:translate-y-1 md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100"
      >
        <WaIcon size={17} />
      </a>
      <Link to={href} className="mt-4 block">
        <p className="eyebrow mb-1.5 truncate text-stone">{product.category?.name || '\u00a0'}</p>
        {/* Names are clamped to two lines (with the space reserved) so prices line up across a row. */}
        <h3 className="display line-clamp-2 min-h-[2.75em] text-[1.15rem] font-normal leading-snug text-ink transition-colors group-hover:text-peacock sm:text-[1.35rem]" title={product.name}>{product.name}</h3>
        <p className="mt-1.5 truncate text-[0.8rem] text-stone">
          {price ? <span className="text-ink">From {price}</span> : 'Price on request'}
          {product.fabric && <span className="hidden sm:inline"> · {product.fabric}</span>}
        </p>
      </Link>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="aspect-[3/4] animate-pulse bg-sand" />
      <div className="mt-4 h-2.5 w-1/3 animate-pulse bg-sand" />
      <div className="mt-2.5 h-4 w-3/4 animate-pulse bg-sand" />
      <div className="mt-2 h-2.5 w-1/4 animate-pulse bg-sand" />
    </div>
  );
}

/** Keeps <title>, meta description/keywords, favicon and OG image in sync with Site Content → SEO. */
export function usePageMeta({ title, description, image } = {}) {
  const { s, img, isSuccess } = useSite();
  useEffect(() => {
    if (!isSuccess && !title) return;
    const brand = s('brand_name');
    document.title = title ? `${title} — ${brand}` : s('seo_title', brand);
    const setMeta = (attr, key, value) => {
      if (!value) return;
      let el = document.head.querySelector(`meta[${attr}="${key}"]`);
      if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el); }
      el.setAttribute('content', value);
    };
    const desc = description || s('seo_description');
    setMeta('name', 'description', desc);
    setMeta('name', 'keywords', s('seo_keywords'));
    setMeta('property', 'og:title', document.title);
    setMeta('property', 'og:description', desc);
    setMeta('property', 'og:image', image ? new URL(image, window.location.origin).href : img('seo_og_image') && new URL(img('seo_og_image'), window.location.origin).href);
    const favicon = img('favicon');
    if (favicon) {
      let link = document.head.querySelector('link[rel="icon"]');
      if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.appendChild(link); }
      link.href = favicon;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, description, image, isSuccess]);
}

export function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const id = hash.slice(1);
      // Wait a frame so the target section has rendered.
      const t = setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
      return () => clearTimeout(t);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname, hash]);
  return null;
}
