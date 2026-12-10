import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Search, X, Phone, SlidersHorizontal } from 'lucide-react';
import { productsApi } from '../../api/client';
import { useSite, useStoreCategories, OCCASIONS } from '../../lib/site';
import { ProductCard, ProductCardSkeleton, WaIcon, AccentTitle, usePageMeta, useReveal } from '../../components/store/ui';

const PER_PAGE = 12;

export default function Collections() {
  const site = useSite();
  const { s, img, waLink, telHref, phoneDisplay } = site;
  const { data: categories = [] } = useStoreCategories();
  const [params, setParams] = useSearchParams();

  const category = params.get('category') ?? '';
  const occasion = params.get('occasion') ?? '';
  const q = params.get('q') ?? '';
  const [search, setSearch] = useState(q);

  const update = patch => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next, { replace: true });
  };

  // Debounce typing into the URL (which drives the query).
  useEffect(() => {
    const t = setTimeout(() => { if (search.trim() !== q) update({ q: search.trim() }); }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);
  useEffect(() => { setSearch(q); }, [q]);

  const filters = { per_page: PER_PAGE, category_id: category || undefined, occasion: occasion || undefined, search: q || undefined };
  const { data, isLoading, isFetchingNextPage, fetchNextPage, hasNextPage } = useInfiniteQuery({
    queryKey: ['public-products', filters],
    queryFn: ({ pageParam }) => productsApi.publicList({ ...filters, page: pageParam }).then(r => r.data),
    initialPageParam: 1,
    getNextPageParam: last => (last.current_page < last.last_page ? last.current_page + 1 : undefined),
  });
  const products = data?.pages.flatMap(p => p.data) ?? [];
  const total = data?.pages[0]?.total;

  const activeCategory = categories.find(c => String(c.id) === category);
  usePageMeta({ title: activeCategory?.name ?? s('collections_title') });
  const ref = useReveal([products.length, isLoading]);

  const banner = img('collections_banner');
  const hasFilters = Boolean(category || occasion || q);

  return (
    <div ref={ref}>
      {/* ── Page header ── */}
      <header className={`relative isolate overflow-hidden ${banner ? 'bg-night text-ivory' : 'bg-ivory-deep text-ink'}`}>
        {banner && (
          <>
            <img src={banner} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover" />
            <div className="absolute inset-0 -z-10 bg-gradient-to-t from-night/85 via-night/50 to-night/30" />
          </>
        )}
        <div className="wrap pb-12 pt-[calc(var(--hdr)+3rem)] sm:pb-16 sm:pt-[calc(var(--hdr)+4.5rem)]">
          <nav aria-label="Breadcrumb" className={`mb-6 text-[0.68rem] uppercase tracking-[0.18em] ${banner ? 'text-ivory/60' : 'text-stone'}`}>
            <Link to="/" className="hover:underline">Home</Link> <span className="mx-2">/</span>
            <span className={banner ? 'text-ivory' : 'text-ink'}>{activeCategory?.name ?? s('collections_title')}</span>
          </nav>
          <p className={`eyebrow mb-4 flex items-center gap-3 ${banner ? 'text-gold-soft' : 'text-peacock'}`}><span className="gold-rule" />{s('collections_badge')}</p>
          <AccentTitle as="h1" text={activeCategory?.name ?? s('collections_title')} className="display text-[3rem] leading-none sm:text-7xl" accentClass={banner ? 'text-peacock-plume' : 'text-peacock'} />
          {(activeCategory?.description || s('collections_subtitle')) && (
            <p className={`mt-5 max-w-xl text-[1.02rem] leading-relaxed ${banner ? 'text-ivory/75' : 'text-stone'}`}>{activeCategory?.description || s('collections_subtitle')}</p>
          )}
        </div>
      </header>

      {/* ── Filter bar ── */}
      <div className="sticky top-[var(--hdr)] z-30 border-b border-hair bg-ivory/95 backdrop-blur-md">
        <div className="wrap flex flex-col gap-3 py-3 lg:flex-row lg:items-center lg:gap-6">
          <div className="scrollbar-none -mx-5 flex gap-2 overflow-x-auto px-5 sm:-mx-8 sm:px-8 lg:mx-0 lg:flex-1 lg:px-0 lg:pr-8 lg:[mask-image:linear-gradient(to_right,black_calc(100%-3rem),transparent)]" role="group" aria-label="Category">
            <FilterChip active={!category} onClick={() => update({ category: '' })}>All</FilterChip>
            {categories.map(c => (
              <FilterChip key={c.id} active={String(c.id) === category} onClick={() => update({ category: String(c.id) === category ? '' : String(c.id) })}>
                {c.name}{c.products_count > 0 && <span className="opacity-50">{c.products_count}</span>}
              </FilterChip>
            ))}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <label className="relative min-w-0 flex-1 lg:w-64 lg:flex-none">
              <span className="sr-only">Search pieces</span>
              <Search size={15} strokeWidth={1.5} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-stone" />
              <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search pieces…"
                className="h-10 w-full border border-hair bg-white pl-10 pr-3 text-sm text-ink placeholder-stone/70 outline-none transition-colors focus:border-ink" />
            </label>
            <label className="relative">
              <span className="sr-only">Occasion</span>
              <SlidersHorizontal size={14} strokeWidth={1.5} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone" />
              <select value={occasion} onChange={e => update({ occasion: e.target.value })}
                className="h-10 appearance-none border border-hair bg-white pl-9 pr-8 text-[0.75rem] uppercase tracking-[0.12em] text-ink outline-none focus:border-ink">
                <option value="">Occasion</option>
                {OCCASIONS.map(o => <option key={o} value={o}>{o.replace('-', ' ')}</option>)}
              </select>
            </label>
          </div>
        </div>
      </div>

      {/* ── Grid ── */}
      <section className="wrap py-10 sm:py-14" aria-live="polite">
        <div className="mb-8 flex flex-wrap items-center gap-3 text-[0.75rem] uppercase tracking-[0.16em] text-stone">
          <span>{total ?? '—'} {total === 1 ? 'piece' : 'pieces'}</span>
          {hasFilters && (
            <button type="button" onClick={() => { setSearch(''); setParams({}, { replace: true }); }}
              className="inline-flex items-center gap-1.5 border-b border-stone/40 pb-0.5 text-ink hover:border-ink">
              <X size={12} /> Clear filters
            </button>
          )}
        </div>

        {isLoading ? (
          <div className="grid grid-cols-2 gap-x-4 gap-y-12 sm:gap-x-6 lg:grid-cols-4 lg:gap-x-8">
            {[...Array(8)].map((_, i) => <ProductCardSkeleton key={i} />)}
          </div>
        ) : products.length === 0 ? (
          <div className="mx-auto max-w-md py-20 text-center">
            <p className="display text-4xl text-ink">Nothing here <em className="italic text-peacock">yet</em></p>
            <p className="mt-4 text-sm leading-relaxed text-stone">We make most pieces to order — tell us what you have in mind and we'll create it for you.</p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              {hasFilters && <button type="button" onClick={() => { setSearch(''); setParams({}, { replace: true }); }} className="btn-line">View all pieces</button>}
              <a href={waLink(`Hello! I'm looking for ${q || activeCategory?.name || 'something specific'}. Can you help?`)} target="_blank" rel="noopener noreferrer" className="btn-ink">
                <WaIcon size={15} className="text-[#25D366]" /> Ask us
              </a>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-x-4 gap-y-12 sm:gap-x-6 lg:grid-cols-4 lg:gap-x-8 lg:gap-y-16">
              {products.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
            </div>
            {hasNextPage && (
              <div className="mt-16 flex flex-col items-center gap-4">
                <p className="text-xs uppercase tracking-[0.16em] text-stone">Showing {products.length} of {total}</p>
                <div className="h-px w-48 bg-hair"><div className="h-px bg-ink transition-all" style={{ width: `${(products.length / total) * 100}%` }} /></div>
                <button type="button" onClick={() => fetchNextPage()} disabled={isFetchingNextPage} className="btn-line mt-2">
                  {isFetchingNextPage ? 'Loading…' : 'Load more'}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* ── Help CTA ── */}
      <section className="border-t border-hair bg-ivory-deep px-5 py-20 text-center sm:py-24">
        <div className="reveal mx-auto max-w-xl">
          <p className="eyebrow mb-4 flex items-center justify-center gap-3 text-peacock"><span className="gold-rule" />{s('collections_cta_tagline', 'Need help choosing?')}<span className="gold-rule" /></p>
          <AccentTitle text={s('collections_cta_title')} className="display text-[2.4rem] leading-tight text-ink sm:text-5xl" />
          {s('collections_cta_body') && <p className="mx-auto mt-5 max-w-md text-[0.98rem] leading-relaxed text-stone">{s('collections_cta_body')}</p>}
          <div className="mt-9 flex flex-col justify-center gap-3 sm:flex-row">
            <a href={waLink("Hello, I'm looking for something specific. Can you help?")} target="_blank" rel="noopener noreferrer" className="btn-ink">
              <WaIcon size={15} className="text-[#25D366]" /> {s('cta_wa_button')}
            </a>
            <a href={telHref} className="btn-line"><Phone size={14} /> {phoneDisplay}</a>
          </div>
        </div>
      </section>
    </div>
  );
}

function FilterChip({ active, onClick, children }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={`chip ${active ? 'border-ink bg-ink text-ivory' : 'border-hair bg-white text-ink hover:border-ink'}`}>
      {children}
    </button>
  );
}
