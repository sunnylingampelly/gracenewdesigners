import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Phone, ChevronDown, Ruler, Scissors, Sparkles, ArrowRight } from 'lucide-react';
import { productsApi } from '../../api/client';
import { useSite, storageUrl, formatPrice, splitList } from '../../lib/site';
import { Img, WaIcon, ProductCard, usePageMeta, useReveal } from '../../components/store/ui';

const PERKS = [Ruler, Scissors, Sparkles];

export default function ProductDetail() {
  const { slug } = useParams();
  const site = useSite();
  const { s, waLink, telHref, phoneDisplay } = site;
  const [active, setActive] = useState(0);
  const [size, setSize] = useState('');
  const scroller = useRef(null);

  const { data: product, isLoading, isError } = useQuery({
    queryKey: ['public-product', slug],
    queryFn: () => productsApi.publicShow(slug).then(r => r.data),
    retry: false,
  });

  const { data: related = [] } = useQuery({
    queryKey: ['public-related', product?.category_id, product?.id],
    queryFn: () => productsApi.publicList({ category_id: product.category_id, exclude: product.id, per_page: 4 }).then(r => r.data.data ?? []),
    enabled: Boolean(product?.category_id),
  });

  useEffect(() => { setActive(0); setSize(''); scroller.current?.scrollTo({ left: 0 }); }, [slug]);

  const images = useMemo(() => {
    const list = [...(product?.images ?? [])].sort((a, b) => (b.is_primary - a.is_primary) || (a.sort_order - b.sort_order));
    return list.map(i => ({ ...i, url: storageUrl(i.path) }));
  }, [product]);

  const sizes = useMemo(() => [...new Set((product?.variants ?? []).map(v => v.size).filter(Boolean))], [product]);
  const price = useMemo(() => {
    const prices = (product?.variants ?? []).map(v => Number(v.selling_price)).filter(Boolean);
    if (!product?.show_price || !prices.length) return null;
    const chosen = size && (product.variants.find(v => v.size === size)?.selling_price);
    return chosen ? formatPrice(chosen) : `${prices.length > 1 && Math.min(...prices) !== Math.max(...prices) ? 'From ' : ''}${formatPrice(Math.min(...prices))}`;
  }, [product, size]);

  usePageMeta({ title: product?.name, description: product?.description?.slice(0, 160), image: images[0]?.url });
  const ref = useReveal([product?.id, related.length]);

  if (isLoading) return <ProductSkeleton />;

  if (isError || !product) {
    return (
      <div className="wrap flex min-h-[70vh] flex-col items-center justify-center pt-[var(--hdr)] text-center">
        <p className="eyebrow mb-4 text-peacock">Not found</p>
        <h1 className="display text-5xl text-ink">This piece has <em className="italic text-peacock">moved</em></h1>
        <p className="mt-4 max-w-sm text-stone">It may have been retired from the collection. Explore what's new instead.</p>
        <Link to="/collections" className="btn-ink mt-10">Browse the collection <ArrowRight size={15} /></Link>
      </div>
    );
  }

  const sku = product.variants?.find(v => v.size === size)?.sku ?? product.variants?.[0]?.sku;
  const pageUrl = `${window.location.origin}/products/${product.slug || product.id}`;
  const waText = [
    s('product_wa_message'),
    `*${product.name}*`,
    size && `Size: ${size}`,
    sku && `Ref: ${sku}`,
    pageUrl,
  ].filter(Boolean).join('\n');
  const waHref = waLink(waText);
  const fittingHref = waLink(`Hello! I'd like to book a fitting consultation for the ${product.name}.\n${pageUrl}`);

  const details = [
    ['Description', product.description],
    ['Fabric', product.fabric],
    ['Craftsmanship', product.craftsmanship],
    ['Fit', product.fit],
    ['Care', product.care_notes],
  ].filter(([, v]) => v);

  const perks = splitList(s('usp_items')).slice(0, 3);
  // "Ask for Price" only makes sense while the price is hidden.
  const waLabel = price ? s('cta_wa_button', 'Enquire on WhatsApp') : s('product_wa_button');

  const onScroll = e => {
    const el = e.currentTarget;
    const slide = el.firstElementChild?.clientWidth || el.clientWidth;
    setActive(Math.min(images.length - 1, Math.round(el.scrollLeft / slide)));
  };

  return (
    <div ref={ref}>
      <div className="pt-[var(--hdr)]">
        {/* Breadcrumb (desktop) */}
        <nav aria-label="Breadcrumb" className="wrap hidden min-w-0 items-center whitespace-nowrap py-6 text-[0.68rem] uppercase tracking-[0.18em] text-stone lg:flex">
          <Link to="/" className="shrink-0 hover:text-ink">Home</Link><span className="mx-2 shrink-0">/</span>
          <Link to="/collections" className="shrink-0 hover:text-ink">Collections</Link><span className="mx-2 shrink-0">/</span>
          {product.category && <><Link to={`/collections?category=${product.category.id}`} className="shrink-0 hover:text-ink">{product.category.name}</Link><span className="mx-2 shrink-0">/</span></>}
          <span className="min-w-0 max-w-[48ch] truncate text-ink" title={product.name}>{product.name}</span>
        </nav>

        <div className="lg:wrap lg:grid lg:grid-cols-12 lg:gap-14">
          {/* ── Gallery ── */}
          <div className="lg:col-span-7">
            {/* Mobile: swipe carousel */}
            <div className="relative lg:hidden">
              <div ref={scroller} onScroll={onScroll} className="scrollbar-none flex snap-x snap-mandatory overflow-x-auto">
                {(images.length ? images : [{ id: 'ph', url: null }]).map((im, i) => (
                  <div key={im.id} className={`w-full shrink-0 snap-start ${images.length > 1 ? 'md:w-1/2' : 'md:mx-auto md:w-2/3'}`}>
                    <Img src={im.url} alt={`${product.name}${i ? ` — view ${i + 1}` : ''}`} priority={i === 0} className="aspect-[4/5] w-full" imgClassName="object-top" label={product.name} />
                  </div>
                ))}
              </div>
              {images.length > 1 && (
                <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 gap-1.5">
                  {images.map((im, i) => (
                    <button key={im.id} type="button" aria-label={`Show image ${i + 1}`}
                      onClick={() => scroller.current?.scrollTo({ left: i * (scroller.current.firstElementChild?.clientWidth || scroller.current.clientWidth), behavior: 'smooth' })}
                      className={`h-1.5 rounded-full transition-all duration-500 ${i === active ? 'w-6 bg-ivory' : 'w-1.5 bg-ivory/50'}`} />
                  ))}
                </div>
              )}
            </div>

            {/* Desktop: editorial stack */}
            <div className="hidden gap-3 lg:grid lg:grid-cols-2">
              {(images.length ? images : [{ id: 'ph', url: null }]).map((im, i) => (
                <Img key={im.id} src={im.url} alt={`${product.name}${i ? ` — view ${i + 1}` : ''}`} priority={i === 0} label={product.name} imgClassName="object-top"
                  className={i === 0 || images.length === 2 ? 'col-span-2 aspect-[4/5]' : 'aspect-[3/4]'} />
              ))}
            </div>
          </div>

          {/* ── Info ── */}
          <div className="lg:col-span-5">
            <div className="wrap py-8 lg:sticky lg:top-[calc(var(--hdr)+1.5rem)] lg:px-0 lg:py-0">
              {product.category?.name && (
                <Link to={`/collections?category=${product.category.id}`} className="eyebrow text-peacock hover:underline">{product.category.name}</Link>
              )}
              <h1 className="display mt-3 break-words text-[2.1rem] leading-[1.08] text-ink sm:text-[2.6rem] xl:text-[2.9rem]">{product.name}</h1>
              {product.collection?.name && <p className="mt-3 text-sm text-stone">{product.collection.name} Collection</p>}

              <div className="mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-y border-hair py-5">
                {price
                  ? <span className="display text-[1.9rem] leading-none text-ink">{price}</span>
                  : <span className="display text-[1.6rem] italic leading-none text-ink">Price on request</span>}
                {product.occasion && (
                  <span className="border border-hair bg-white px-3 py-1.5 text-[0.64rem] uppercase leading-none tracking-[0.18em] text-stone">{product.occasion.replace(/-/g, ' ')}</span>
                )}
              </div>

              {sizes.length > 0 && (
                <div className="mt-7">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="eyebrow text-ink">Size {size && <span className="ml-2 normal-case tracking-normal text-stone">— {size}</span>}</p>
                    <span className="text-xs text-stone">Made to your measurements</span>
                  </div>
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Size">
                    {sizes.map(sz => (
                      <button key={sz} type="button" role="radio" aria-checked={size === sz} onClick={() => setSize(size === sz ? '' : sz)}
                        className={`min-h-[2.75rem] min-w-[3.25rem] border px-3 text-sm transition-colors duration-300 ${size === sz ? 'border-ink bg-ink text-ivory' : 'border-hair bg-white text-ink hover:border-ink'}`}>
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-8 hidden space-y-3 lg:block">
                <a href={waHref} target="_blank" rel="noopener noreferrer" className="btn-ink w-full"><WaIcon size={16} className="text-[#25D366]" /> {waLabel}</a>
                <a href={telHref} className="btn-line w-full"><Phone size={14} /> {s('product_call_button')} · {phoneDisplay}</a>
              </div>
              <a href={fittingHref} target="_blank" rel="noopener noreferrer" className="link-lux mt-6 text-peacock">{s('product_fitting_button')} <ArrowRight size={14} /></a>

              {s('product_price_note') && (
                <p className="mt-7 border-l-2 border-gold bg-ivory-deep px-5 py-4 text-[0.85rem] leading-relaxed text-stone">{s('product_price_note')}</p>
              )}

              {details.length > 0 && (
                <div className="mt-8 border-t border-hair">
                  {details.map(([label, value], i) => (
                    <details key={label} open={i === 0} className="group border-b border-hair">
                      <summary className="flex cursor-pointer list-none items-center justify-between py-5 text-[0.72rem] font-medium uppercase tracking-[0.2em] text-ink [&::-webkit-details-marker]:hidden">
                        {label}
                        <ChevronDown size={16} strokeWidth={1.4} className="transition-transform duration-300 group-open:rotate-180" />
                      </summary>
                      <p className="whitespace-pre-line pb-6 text-[0.95rem] leading-relaxed text-stone">{value}</p>
                    </details>
                  ))}
                </div>
              )}

              {perks.length > 0 && (
                <ul className="mt-8 grid grid-cols-3 gap-2 text-center">
                  {perks.map((perk, i) => {
                    const Icon = PERKS[i];
                    return (
                      <li key={perk} className="flex flex-col items-center gap-2 bg-ivory-deep px-2 py-4">
                        <Icon size={18} strokeWidth={1.3} className="text-gold" />
                        <span className="text-[0.66rem] uppercase leading-snug tracking-[0.12em] text-ink/75">{perk}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── Related ── */}
      {related.length > 0 && (
        <section className="mt-16 border-t border-hair bg-white py-16 sm:py-24 lg:mt-24">
          <div className="wrap">
            <div className="reveal mb-10 flex items-end justify-between gap-4">
              <h2 className="display text-4xl text-ink sm:text-5xl">{s('product_related_title')}</h2>
              {product.category && <Link to={`/collections?category=${product.category.id}`} className="link-lux shrink-0 text-peacock">View all <ArrowRight size={14} /></Link>}
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-12 sm:gap-x-6 lg:grid-cols-4 lg:gap-x-8">
              {related.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
            </div>
          </div>
        </section>
      )}

      {/* ── Mobile sticky enquiry bar ── */}
      <div className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-hair bg-ivory/95 backdrop-blur-md lg:hidden">
        <div className="flex gap-2 p-3">
          <a href={telHref} aria-label={`Call ${phoneDisplay}`} className="flex h-[3.25rem] w-[3.25rem] shrink-0 items-center justify-center border border-ink/25 text-ink">
            <Phone size={18} strokeWidth={1.4} />
          </a>
          <a href={waHref} target="_blank" rel="noopener noreferrer" className="btn-ink flex-1 px-4">
            <WaIcon size={16} className="text-[#25D366]" /> {waLabel}
          </a>
        </div>
      </div>
    </div>
  );
}

function ProductSkeleton() {
  return (
    <div className="lg:wrap lg:grid lg:grid-cols-12 lg:gap-14 lg:pt-[calc(var(--hdr)+4rem)]" aria-busy="true">
      <div className="aspect-[4/5] animate-pulse bg-sand lg:col-span-7" />
      <div className="wrap space-y-4 py-8 lg:col-span-5 lg:px-0 lg:py-0">
        <div className="h-3 w-24 animate-pulse bg-sand" />
        <div className="h-12 w-3/4 animate-pulse bg-sand" />
        <div className="h-16 w-full animate-pulse bg-sand" />
        <div className="h-12 w-full animate-pulse bg-sand" />
      </div>
    </div>
  );
}
