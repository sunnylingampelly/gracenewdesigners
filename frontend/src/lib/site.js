import { useQuery } from '@tanstack/react-query';
import { siteSettingsApi, categoriesApi } from '../api/client';

/**
 * Single source of truth for storefront content. Every text and image on the public site
 * comes from Admin → Site Content via /api/public/site-settings. The fallbacks below mirror
 * the database defaults and are only used while the API is unreachable, so the page never
 * renders blank.
 */
const FALLBACK = {
  brand_name: 'Grace New Designers',
  brand_tagline: 'Designer Menswear · Made to Measure',
  contact_phone: '918181816202',
  contact_phone_display: '+91 81818 16202',
  contact_whatsapp: '918181816202',
  store_hours: 'Mon–Sat · 10am–7pm',
  copyright_text: `© ${new Date().getFullYear()} Grace New Designers`,
  hero_badge: 'Designer Menswear · Made to Measure',
  hero_title: 'Dressed for',
  hero_title_accent: 'every occasion',
  hero_subtitle: 'Bespoke suits, sherwanis and occasion wear — crafted to your measurements and personality.',
  hero_cta: 'View Collections',
  hero_cta_secondary: 'Call Us',
  featured_tagline: 'Curated for him',
  featured_title: 'The Collection',
  featured_cta: 'View all',
  craft_tagline: 'Our Process',
  craft_title: 'Every garment made for you',
  gallery_tagline: 'Our work',
  gallery_title: 'Gallery',
  gallery_cta: 'Browse all',
  cta_title: 'Ready for your perfect fit?',
  cta_wa_button: 'Chat on WhatsApp',
  collections_title: 'Our Catalogue',
  footer_col2_title: 'Collections',
  footer_col3_title: 'Services',
  footer_col4_title: 'Contact',
  product_wa_button: 'Ask for Price on WhatsApp',
  product_wa_message: "Hello Grace New Designers! I'm interested in:",
  product_call_button: 'Call the Studio',
  product_fitting_button: 'Book a Fitting Consultation',
  product_related_title: 'You may also like',
};

export const OCCASIONS = ['wedding', 'formal', 'festive', 'casual', 'black-tie'];

/** Public URL for a file stored by Laravel on the public disk. */
export const storageUrl = path => (path ? `/storage/${String(path).replace(/^\/?(storage\/)?/, '')}` : null);

/** Comma- or newline-separated admin field → array. */
export const splitList = value =>
  String(value ?? '').split(/[\n,]/).map(x => x.trim()).filter(Boolean);

/** "A | B | C" per line → [["A","B","C"], …]. */
export const parseRows = value =>
  String(value ?? '').split('\n').map(l => l.split('|').map(x => x.trim())).filter(r => r[0]);

const digits = v => String(v ?? '').replace(/\D/g, '');

export function useSettings() {
  return useQuery({
    queryKey: ['public-settings'],
    queryFn: () => siteSettingsApi.publicGet().then(r => r.data ?? {}),
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });
}

export function useStoreCategories() {
  return useQuery({
    queryKey: ['storefront-categories'],
    queryFn: () => categoriesApi.storefront().then(r => r.data ?? []),
    staleTime: 60_000,
  });
}

/** Convenience accessors over the settings map. */
export function useSite() {
  const query = useSettings();
  const map = query.data ?? {};

  const s = (key, fallback) => {
    const v = map[key];
    if (v !== undefined && v !== null && String(v).trim() !== '') return v;
    return fallback ?? FALLBACK[key] ?? '';
  };
  const img = key => storageUrl(map[key]);

  const wa = digits(s('contact_whatsapp')) || digits(s('contact_phone'));
  const phone = digits(s('contact_phone'));
  const waLink = text => `https://wa.me/${wa}${text ? `?text=${encodeURIComponent(text)}` : ''}`;

  return {
    ...query,
    settings: map,
    s,
    img,
    brand: s('brand_name'),
    logo: img('brand_logo') || '/logo.png',
    waLink,
    telHref: `tel:+${phone}`,
    phoneDisplay: s('contact_phone_display'),
    maintenance: String(map.maintenance_mode) === '1',
  };
}

/** Title with its last word set in italic accent — "The Collection" → The *Collection*. */
export function splitAccent(title) {
  const words = String(title ?? '').trim().split(/\s+/);
  if (words.length < 2) return [title, ''];
  return [words.slice(0, -1).join(' '), words.at(-1)];
}

export function formatPrice(value) {
  const n = Number(value);
  if (!n) return null;
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);
}
