import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Phone, ArrowRight, ArrowUpRight, MapPin, Clock, Quote } from 'lucide-react';
import { productsApi } from '../../api/client';
import { useSite, useStoreCategories, splitList, parseRows, storageUrl } from '../../lib/site';
import { Img, WaIcon, SectionHead, ProductCard, ProductCardSkeleton, AccentTitle, useReveal } from '../../components/store/ui';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

export default function Home() {
  const site = useSite();
  const { data: categories = [] } = useStoreCategories();

  const { data: products, isLoading: productsLoading } = useQuery({
    queryKey: ['public-products-home'],
    queryFn: () => productsApi.publicList({ per_page: 16 }).then(r => r.data.data ?? []),
    staleTime: 30_000,
  });

  const ref = useReveal([site.isSuccess, products?.length, categories.length]);

  return (
    <div ref={ref}>
      <Hero site={site} />
      <Highlights site={site} />
      <Categories site={site} categories={categories} />
      <Featured site={site} products={products} loading={productsLoading} />
      <Craft site={site} />
      <Occasions site={site} />
      <Gallery site={site} products={products} />
      <Testimonials site={site} />
      <CtaBanner site={site} />
      <Visit site={site} />
    </div>
  );
}

/* ───────────────────────── Hero ───────────────────────── */
function Hero({ site }) {
  const { s, img, telHref } = site;
  const desktop = img('hero_image');
  const mobile = img('hero_image_mobile') || desktop;
  const hasImage = Boolean(desktop || mobile);

  return (
    <section className="relative isolate flex min-h-[100svh] items-end overflow-hidden bg-night text-ivory" aria-label="Introduction">
      {hasImage ? (
        <>
          <picture className="absolute inset-0 -z-10">
            {mobile && <source media="(max-width: 767px)" srcSet={mobile} />}
            <img src={desktop || mobile} alt="" fetchpriority="high" className="h-full w-full animate-ken-burns object-cover" />
          </picture>
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-night via-night/45 to-night/10" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-night/70 via-night/20 to-transparent" />
        </>
      ) : (
        <div className="absolute inset-0 -z-10" aria-hidden="true">
          <div className="absolute -right-40 -top-40 h-[42rem] w-[42rem] rounded-full bg-peacock/30 blur-[140px]" />
          <div className="absolute -bottom-52 -left-40 h-[36rem] w-[36rem] rounded-full bg-peacock-plume/15 blur-[140px]" />
          <img src={site.logo} alt="" className="absolute right-[-6%] top-1/2 hidden h-[78%] -translate-y-1/2 opacity-[0.07] md:block" />
        </div>
      )}

      <div className="wrap relative pb-24 pt-[calc(var(--hdr)+3rem)] sm:pb-28 lg:pb-32">
        <div className="max-w-3xl">
          <p className="eyebrow mb-6 flex items-center gap-4 text-gold-soft animate-fade-up">
            <span className="gold-rule" />{s('hero_badge')}
          </p>
          <h1 className="display text-[3.4rem] leading-[0.95] sm:text-7xl lg:text-[6.6rem] animate-fade-up" style={{ animationDelay: '120ms' }}>
            {s('hero_title')}<br />
            <em className="italic text-peacock-plume">{s('hero_title_accent')}</em>
          </h1>
          <p className="mt-7 max-w-md text-[1rem] leading-relaxed text-ivory/80 sm:text-[1.06rem] animate-fade-up" style={{ animationDelay: '240ms' }}>
            {s('hero_subtitle')}
          </p>
          <div className="mt-10 flex flex-col gap-3 sm:flex-row animate-fade-up" style={{ animationDelay: '360ms' }}>
            <Link to="/collections" className="btn-ivory">{s('hero_cta')} <ArrowRight size={15} strokeWidth={1.5} /></Link>
            <a href={telHref} className="btn-ghost"><Phone size={14} strokeWidth={1.5} /> {s('hero_cta_secondary')}</a>
          </div>
        </div>

        {s('hero_season_text') && (
          <div className="absolute bottom-24 right-12 hidden text-right lg:block animate-fade-in" style={{ animationDelay: '700ms' }}>
            <p className="eyebrow mb-2 text-gold-soft">{s('hero_season_label', 'Current Season')}</p>
            <p className="display max-w-[16rem] text-3xl italic leading-tight text-ivory/70">{s('hero_season_text')}</p>
          </div>
        )}
      </div>

      <div className="absolute bottom-6 left-1/2 hidden h-12 w-px -translate-x-1/2 overflow-hidden bg-ivory/15 sm:block" aria-hidden="true">
        <span className="block h-full w-full animate-scroll-cue bg-ivory/80" />
      </div>
    </section>
  );
}

/* ───────────────────────── Highlights strip ───────────────────────── */
function Highlights({ site }) {
  const items = splitList(site.s('usp_items'));
  if (!items.length) return null;
  const row = [...items, ...items];
  return (
    <div className="overflow-hidden border-b border-hair bg-ivory-deep py-5" aria-label="Highlights">
      <ul className="flex w-max animate-marquee items-center motion-reduce:animate-none lg:w-full lg:animate-none lg:justify-center">
        {row.map((item, i) => (
          <li key={i} className={`flex items-center whitespace-nowrap ${i >= items.length ? 'lg:hidden' : ''}`} aria-hidden={i >= items.length}>
            <span className="px-7 font-display text-[1.15rem] italic text-ink/80 lg:px-9">{item}</span>
            <span className="h-1.5 w-1.5 rotate-45 bg-gold" />
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ───────────────────────── Categories ───────────────────────── */
function Categories({ site, categories }) {
  const list = categories.filter(c => c.products_count > 0 || c.image_path);
  if (!list.length) return null;
  // Size the desktop grid to the count so there's never a lone tile on a second row.
  const n = Math.min(list.length, 8);
  const cols = { 1: 'lg:grid-cols-2', 2: 'lg:grid-cols-2', 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4', 5: 'lg:grid-cols-5', 6: 'lg:grid-cols-3', 7: 'lg:grid-cols-4', 8: 'lg:grid-cols-4' }[n];
  return (
    <section className="py-20 sm:py-28">
      <div className="wrap">
        <SectionHead eyebrow={site.s('categories_tagline', 'Explore')} title={site.s('categories_title', 'Shop by Category')}
          action={<Link to="/collections" className="link-lux reveal text-peacock">All pieces <ArrowRight size={14} /></Link>} />
      </div>
      <ul className={`scrollbar-none snap-row px-5 sm:px-8 lg:mx-auto lg:grid lg:max-w-[88rem] lg:gap-6 lg:overflow-visible lg:px-12 ${cols}`}>
        {list.slice(0, 8).map((c, i) => (
          <li key={c.id} className="reveal w-[68vw] shrink-0 sm:w-[42vw] lg:w-auto" style={{ transitionDelay: `${(i % 4) * 90}ms` }}>
            <Link to={`/collections?category=${c.id}`} className="group block">
              <div className="relative aspect-[3/4] overflow-hidden">
                <Img src={storageUrl(c.image_path)} alt={c.name} className="absolute inset-0" label={c.name}
                  imgClassName="transition-transform duration-[1.6s] ease-luxe group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-night/70 via-night/0 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-5 text-ivory">
                  <div>
                    <h3 className="display text-[1.8rem] leading-none">{c.name}</h3>
                    {c.products_count > 0 && <p className="mt-2 text-[0.68rem] uppercase tracking-[0.2em] text-ivory/70">{c.products_count} {c.products_count === 1 ? 'piece' : 'pieces'}</p>}
                  </div>
                  <span className="flex h-10 w-10 items-center justify-center rounded-full border border-ivory/40 transition-all duration-500 group-hover:border-ivory group-hover:bg-ivory group-hover:text-ink">
                    <ArrowUpRight size={16} strokeWidth={1.4} />
                  </span>
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ───────────────────────── Featured products ───────────────────────── */
function Featured({ site, products, loading }) {
  const { s } = site;
  if (!loading && !products?.length) return null;
  const items = (products ?? []).slice(0, 8);
  return (
    <section className="bg-white py-20 sm:py-28" aria-label={s('featured_title')}>
      <div className="wrap">
        <SectionHead eyebrow={s('featured_tagline')} title={s('featured_title')}
          action={<Link to="/collections" className="link-lux reveal text-peacock">{s('featured_cta').replace(/[→›»]/g, '').trim()} <ArrowRight size={14} /></Link>} />
        <div className="grid grid-cols-2 gap-x-4 gap-y-12 sm:gap-x-6 lg:grid-cols-4 lg:gap-x-8 lg:gap-y-16">
          {loading
            ? [...Array(8)].map((_, i) => <ProductCardSkeleton key={i} />)
            : items.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── Craft / process ───────────────────────── */
function Craft({ site }) {
  const { s, img } = site;
  const steps = parseRows(s('process_steps'));
  return (
    <section id="craft" className="scroll-mt-[var(--hdr)] py-20 sm:py-28">
      <div className="wrap grid items-center gap-14 lg:grid-cols-12 lg:gap-20">
        <div className="reveal relative lg:col-span-5">
          <div className="absolute -bottom-4 -left-4 hidden h-full w-full border border-gold/40 sm:block" aria-hidden="true" />
          <Img src={img('craft_image')} alt={s('craft_title')} className="aspect-[4/5]" label="Made to your measure" />
        </div>
        <div className="lg:col-span-7">
          <div className="reveal">
            <p className="eyebrow mb-5 flex items-center gap-3 text-peacock"><span className="gold-rule" />{s('craft_tagline')}</p>
            <AccentTitle text={s('craft_title')} className="h-section text-ink" />
            {s('craft_body') && <p className="mt-6 max-w-xl text-[1.02rem] leading-relaxed text-stone">{s('craft_body')}</p>}
          </div>
          {steps.length > 0 && (
            <ol className="mt-10 grid gap-px overflow-hidden border border-hair bg-hair sm:grid-cols-2">
              {steps.map(([title, desc], i) => (
                <li key={title + i} className="reveal group bg-ivory p-6 transition-colors duration-500 hover:bg-white sm:p-7" style={{ transitionDelay: `${i * 90}ms` }}>
                  <span className="display text-[1.05rem] italic text-gold">{ROMAN[i] ?? i + 1}</span>
                  <h3 className="mt-2 text-[0.95rem] font-medium text-ink">{title}</h3>
                  {desc && <p className="mt-2 text-sm leading-relaxed text-stone">{desc}</p>}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── Occasions ───────────────────────── */
function Occasions({ site }) {
  const { s, img } = site;
  const cards = [1, 2, 3]
    .map(n => ({ n, title: s(`occasion_${n}_title`), text: s(`occasion_${n}_text`), filter: s(`occasion_${n}_filter`), image: img(`occasion_${n}_image`) }))
    .filter(c => c.title);
  if (!cards.length) return null;
  return (
    <section id="occasions" className="scroll-mt-[var(--hdr)] bg-night py-20 text-ivory sm:py-28" aria-label={s('occasions_title')}>
      <div className="wrap">
        <SectionHead tone="dark" eyebrow={s('occasions_tagline')} title={s('occasions_title')} />
      </div>
      <ul className="scrollbar-none snap-row px-5 sm:px-8 lg:mx-auto lg:grid lg:max-w-[88rem] lg:grid-cols-3 lg:gap-6 lg:overflow-visible lg:px-12">
        {cards.map((c, i) => (
          <li key={c.n} className="reveal w-[80vw] shrink-0 sm:w-[46vw] lg:w-auto" style={{ transitionDelay: `${i * 110}ms` }}>
            <Link to={c.filter ? `/collections?occasion=${encodeURIComponent(c.filter)}` : '/collections'} className="group relative block aspect-[3/4] overflow-hidden bg-ink-soft lg:aspect-[4/5]">
              {c.image ? (
                <Img src={c.image} alt={c.title} className="absolute inset-0" imgClassName="transition-transform duration-[1.8s] ease-luxe group-hover:scale-105" />
              ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-peacock-deep/60 via-ink-soft to-night" aria-hidden="true" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-night via-night/40 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
                <span className="display text-lg italic text-gold-soft">0{i + 1}</span>
                <h3 className="display mt-1 text-[2.1rem] leading-[1.05] sm:text-[2.4rem]">{c.title}</h3>
                {c.text && <p className="mt-3 max-w-xs text-sm leading-relaxed text-ivory/70">{c.text}</p>}
                <span className="link-lux mt-6 text-ivory">Explore <ArrowRight size={14} /></span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ───────────────────────── Gallery (product imagery) ───────────────────────── */
function Gallery({ site, products }) {
  const { s } = site;
  const shots = (products ?? []).flatMap(p => (p.images?.length ? p.images : p.primary_image ? [p.primary_image] : []).map(im => ({ p, path: im.path }))).slice(0, 9);
  if (shots.length < 3) return null;
  const spans = ['row-span-2', '', '', 'row-span-2', '', '', '', 'row-span-2', ''];
  return (
    <section id="gallery" className="scroll-mt-[var(--hdr)] bg-white py-20 sm:py-28">
      <div className="wrap">
        <SectionHead eyebrow={s('gallery_tagline')} title={s('gallery_title')}
          action={<Link to="/collections" className="link-lux reveal text-peacock">{s('gallery_cta').replace(/[→›»]/g, '').trim()} <ArrowRight size={14} /></Link>} />
        <div className="grid grid-flow-row-dense auto-rows-[9.5rem] grid-cols-2 gap-2 sm:auto-rows-[13rem] sm:gap-3 lg:grid-cols-4 lg:auto-rows-[15rem]">
          {shots.map(({ p, path }, i) => (
            <Link key={path + i} to={`/products/${p.slug || p.id}`} className={`reveal group relative overflow-hidden ${spans[i] ?? ''}`} style={{ transitionDelay: `${(i % 4) * 70}ms` }}>
              <Img src={storageUrl(path)} alt={p.name} className="absolute inset-0" imgClassName="transition-transform duration-[1.4s] ease-luxe group-hover:scale-105" />
              <div className="absolute inset-0 flex items-end bg-gradient-to-t from-night/70 via-transparent to-transparent p-4 opacity-0 transition-opacity duration-500 group-hover:opacity-100">
                <p className="display text-lg text-ivory">{p.name}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────── Testimonials ───────────────────────── */
function Testimonials({ site }) {
  const { s } = site;
  const rows = parseRows(s('testimonials'));
  if (!rows.length) return null;
  return (
    <section className="py-20 sm:py-28" aria-label={s('testimonials_title')}>
      <div className="wrap">
        <SectionHead align="center" eyebrow={s('testimonials_tagline', 'Kind words')} title={s('testimonials_title', 'From our clients')} />
      </div>
      <ul className="scrollbar-none snap-row px-5 sm:px-8 lg:mx-auto lg:grid lg:max-w-[88rem] lg:grid-cols-3 lg:gap-8 lg:overflow-visible lg:px-12">
        {rows.slice(0, 6).map(([quote, name, occasion], i) => (
          <li key={i} className="reveal w-[84vw] shrink-0 sm:w-[60vw] lg:w-auto" style={{ transitionDelay: `${(i % 3) * 100}ms` }}>
            <figure className="flex h-full flex-col border border-hair bg-white p-8 sm:p-10">
              <Quote size={26} strokeWidth={1} className="text-gold" />
              <blockquote className="display mt-5 flex-1 text-[1.45rem] italic leading-snug text-ink">{quote}</blockquote>
              {name && (
                <figcaption className="mt-8 border-t border-hair pt-5 text-[0.7rem] uppercase tracking-[0.2em] text-stone">
                  <span className="text-ink">{name}</span>{occasion && <> · {occasion}</>}
                </figcaption>
              )}
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ───────────────────────── CTA banner ───────────────────────── */
function CtaBanner({ site }) {
  const { s, img, waLink, telHref, phoneDisplay, brand } = site;
  const bg = img('cta_image');
  return (
    <section className="relative isolate overflow-hidden bg-ink py-24 text-center text-ivory sm:py-32">
      {bg ? (
        <>
          <img src={bg} alt="" loading="lazy" className="absolute inset-0 -z-10 h-full w-full object-cover" />
          <div className="absolute inset-0 -z-10 bg-night/75" />
        </>
      ) : (
        <div className="absolute inset-0 -z-10" aria-hidden="true">
          <div className="absolute left-1/2 top-0 h-[30rem] w-[30rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-peacock/35 blur-[120px]" />
        </div>
      )}
      <div className="wrap reveal max-w-3xl">
        <p className="eyebrow mb-5 flex items-center justify-center gap-3 text-gold-soft"><span className="gold-rule" />{s('cta_tagline', 'Personal service, always')}<span className="gold-rule" /></p>
        <AccentTitle text={s('cta_title')} className="display text-[2.6rem] leading-[1.05] sm:text-6xl" accentClass="text-peacock-plume" />
        {s('cta_body') && <p className="mx-auto mt-6 max-w-lg text-[1.02rem] leading-relaxed text-ivory/70">{s('cta_body')}</p>}
        <div className="mt-10 flex flex-col justify-center gap-3 sm:flex-row">
          <a href={waLink(`Hello ${brand}! I'd like to discuss a custom outfit.`)} target="_blank" rel="noopener noreferrer" className="btn-ivory">
            <WaIcon size={16} className="text-[#1DA851]" /> {s('cta_wa_button')}
          </a>
          <a href={telHref} className="btn-ghost"><Phone size={14} /> {s('cta_phone_button', phoneDisplay)}</a>
        </div>
        {s('cta_footnote') && <p className="mt-7 text-xs tracking-[0.08em] text-ivory/40">{s('cta_footnote')}</p>}
      </div>
    </section>
  );
}

/* ───────────────────────── Visit the studio ───────────────────────── */
function Visit({ site }) {
  const { s, img, telHref, phoneDisplay, waLink, logo } = site;
  const address = s('contact_address');
  const mapUrl = s('store_map_url') || (address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : '');
  return (
    <section id="visit" className="scroll-mt-[var(--hdr)] bg-ivory-deep">
      <div className="grid lg:grid-cols-2">
        <div className="relative min-h-[22rem] lg:min-h-[36rem]">
          {img('visit_image') ? (
            <Img src={img('visit_image')} alt={s('visit_title', 'Our studio')} className="absolute inset-0" />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center overflow-hidden bg-night" aria-hidden="true">
              <div className="absolute h-[28rem] w-[28rem] rounded-full bg-peacock/30 blur-[110px]" />
              <img src={logo} alt="" className="relative h-44 w-auto opacity-90 sm:h-56" />
            </div>
          )}
        </div>
        <div className="reveal flex items-center px-5 py-16 sm:px-12 lg:px-20 lg:py-24">
          <div className="max-w-md">
            <p className="eyebrow mb-5 flex items-center gap-3 text-peacock"><span className="gold-rule" />{s('visit_tagline', 'Visit the studio')}</p>
            <AccentTitle text={s('visit_title', 'Come in for a fitting')} className="h-section text-ink" as="h2" />
            <ul className="mt-9 space-y-5 text-[0.95rem] text-ink/80">
              {address && <li className="flex gap-4"><MapPin size={18} strokeWidth={1.3} className="mt-0.5 shrink-0 text-gold" /><span className="leading-relaxed">{address}</span></li>}
              {s('store_hours') && <li className="flex gap-4"><Clock size={18} strokeWidth={1.3} className="mt-0.5 shrink-0 text-gold" />{s('store_hours')}</li>}
              <li className="flex gap-4"><Phone size={18} strokeWidth={1.3} className="mt-0.5 shrink-0 text-gold" /><a href={telHref} className="hover:text-peacock">{phoneDisplay}</a></li>
            </ul>
            <div className="mt-10 flex flex-col gap-3 sm:flex-row">
              {mapUrl && <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="btn-ink">Get directions <ArrowUpRight size={15} /></a>}
              <a href={waLink(`Hello! I'd like to book a fitting appointment.`)} target="_blank" rel="noopener noreferrer" className="btn-line">
                <WaIcon size={15} className="text-[#1DA851]" /> Book a visit
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
