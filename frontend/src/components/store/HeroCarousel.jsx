import { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Phone, ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { heroSlidesApi } from '../../api/client';
import { storageUrl } from '../../lib/site';

/**
 * Homepage hero carousel. Slides come from Admin → Site Content → Hero Section, each with its own
 * photo, copy and buttons. With no slides, the single hero_* settings are shown as one slide.
 */
function useHeroSlides(site) {
  const { s, img, telHref } = site;
  const query = useQuery({
    queryKey: ['public-hero-slides'],
    queryFn: () => heroSlidesApi.publicList().then(r => r.data ?? []),
    staleTime: 30_000,
  });

  const slides = (query.data ?? []).map(sl => ({
    id: sl.id,
    image: storageUrl(sl.image),
    imageMobile: storageUrl(sl.image_mobile),
    badge: sl.badge,
    heading: sl.heading,
    accent: sl.heading_accent,
    subheading: sl.subheading,
    cta: sl.cta_label ? { label: sl.cta_label, href: sl.cta_link || '/collections' } : null,
    cta2: sl.cta2_label ? { label: sl.cta2_label, href: sl.cta2_link || telHref } : null,
  }));

  if (!slides.length && !query.isLoading) {
    slides.push({
      id: 'default',
      image: img('hero_image'),
      imageMobile: img('hero_image_mobile'),
      badge: s('hero_badge'),
      heading: s('hero_title'),
      accent: s('hero_title_accent'),
      subheading: s('hero_subtitle'),
      cta: { label: s('hero_cta'), href: '/collections' },
      cta2: { label: s('hero_cta_secondary'), href: telHref },
    });
  }
  return { slides, loading: query.isLoading };
}

/** Site paths use the router; everything else (https, tel:, wa.me…) is a normal link. */
function SmartLink({ href, className, children }) {
  if (href?.startsWith('/')) return <Link to={href} className={className}>{children}</Link>;
  const external = /^https?:\/\//i.test(href ?? '') && !href.includes(window.location.host);
  return (
    <a href={href} className={className} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
      {children}
    </a>
  );
}

export default function HeroCarousel({ site }) {
  const { slides, loading } = useHeroSlides(site);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(() =>
    typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches));
  const touchX = useRef(null);

  const count = slides.length;
  const multi = count > 1;
  const seconds = Math.min(30, Math.max(3, Number(site.s('hero_slide_interval', '6')) || 6));
  const index = count ? Math.min(active, count - 1) : 0;
  const current = slides[index];

  const go = useCallback(i => setActive(((i % count) + count) % count), [count]);
  const next = useCallback(() => go(index + 1), [go, index]);
  const prev = useCallback(() => go(index - 1), [go, index]);

  const onKeyDown = e => {
    if (!multi) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
    if (e.key === 'ArrowLeft')  { e.preventDefault(); prev(); }
  };
  const onTouchStart = e => { touchX.current = e.touches[0].clientX; };
  const onTouchEnd = e => {
    if (touchX.current == null || !multi) return;
    const dx = e.changedTouches[0].clientX - touchX.current;
    touchX.current = null;
    if (Math.abs(dx) > 50) (dx < 0 ? next : prev)();
  };

  return (
    <section
      className="relative isolate flex min-h-[100svh] items-end overflow-hidden bg-night text-ivory"
      aria-label="Introduction"
      aria-roledescription={multi ? 'carousel' : undefined}
      onKeyDown={onKeyDown}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {/* Backgrounds: every slide is stacked and cross-faded, with a slow zoom on the active one. */}
      {slides.map((sl, i) => {
        const on = i === index;
        const src = sl.image || sl.imageMobile;
        return (
          <div
            key={sl.id}
            className={`absolute inset-0 -z-10 transition-opacity duration-[1200ms] ease-out ${on ? 'opacity-100' : 'opacity-0'}`}
            aria-hidden="true"
          >
            {src ? (
              <>
                <picture className="absolute inset-0">
                  {sl.imageMobile && <source media="(max-width: 767px)" srcSet={sl.imageMobile} />}
                  <img
                    src={src}
                    alt=""
                    fetchpriority={i === 0 ? 'high' : 'low'}
                    decoding={i === 0 ? 'sync' : 'async'}
                    className={`h-full w-full object-cover transition-transform ease-out ${on ? 'scale-100 duration-[8000ms]' : 'scale-[1.08] duration-[1200ms]'}`}
                  />
                </picture>
                <div className="absolute inset-0 bg-gradient-to-t from-night via-night/45 to-night/10" />
                <div className="absolute inset-0 bg-gradient-to-r from-night/70 via-night/20 to-transparent" />
              </>
            ) : (
              <>
                <div className="absolute -right-40 -top-40 h-[42rem] w-[42rem] rounded-full bg-peacock/30 blur-[140px]" />
                <div className="absolute -bottom-52 -left-40 h-[36rem] w-[36rem] rounded-full bg-peacock-plume/15 blur-[140px]" />
                <img src={site.logo} alt="" className="absolute right-[-6%] top-1/2 hidden h-[78%] -translate-y-1/2 opacity-[0.07] md:block" />
              </>
            )}
          </div>
        );
      })}

      <div className={`wrap relative pt-[calc(var(--hdr)+3rem)] ${multi ? 'pb-32 sm:pb-36 lg:pb-40' : 'pb-24 sm:pb-28 lg:pb-32'}`}>
        {current && !loading && (
          <div
            key={current.id}
            className="max-w-3xl"
            role={multi ? 'group' : undefined}
            aria-roledescription={multi ? 'slide' : undefined}
            aria-label={multi ? `${index + 1} of ${count}` : undefined}
            aria-live={multi ? (paused ? 'polite' : 'off') : undefined}
          >
            {current.badge && (
              <p className="eyebrow mb-6 flex items-center gap-4 text-gold-soft animate-fade-up">
                <span className="gold-rule" />{current.badge}
              </p>
            )}
            {(current.heading || current.accent) && (
              <SlideHeading first={index === 0} style={{ animationDelay: '120ms' }}>
                {current.heading}
                {current.heading && current.accent && <br />}
                {current.accent && <em className="italic text-peacock-plume">{current.accent}</em>}
              </SlideHeading>
            )}
            {current.subheading && (
              <p className="mt-7 max-w-md text-[1rem] leading-relaxed text-ivory/80 sm:text-[1.06rem] animate-fade-up" style={{ animationDelay: '240ms' }}>
                {current.subheading}
              </p>
            )}
            {(current.cta || current.cta2) && (
              <div className="mt-10 flex flex-col gap-3 sm:flex-row animate-fade-up" style={{ animationDelay: '360ms' }}>
                {current.cta && (
                  <SmartLink href={current.cta.href} className="btn-ivory">
                    {current.cta.label} <ArrowRight size={15} strokeWidth={1.5} />
                  </SmartLink>
                )}
                {current.cta2 && (
                  <SmartLink href={current.cta2.href} className="btn-ghost">
                    {current.cta2.href?.startsWith('tel:') && <Phone size={14} strokeWidth={1.5} />}
                    {current.cta2.label}
                  </SmartLink>
                )}
              </div>
            )}
          </div>
        )}

        {site.s('hero_season_text') && (
          <div className={`absolute right-12 hidden text-right lg:block animate-fade-in ${multi ? 'bottom-40' : 'bottom-24'}`} style={{ animationDelay: '700ms' }}>
            <p className="eyebrow mb-2 text-gold-soft">{site.s('hero_season_label', 'Current Season')}</p>
            <p className="display max-w-[16rem] text-3xl italic leading-tight text-ivory/70">{site.s('hero_season_text')}</p>
          </div>
        )}
      </div>

      {multi ? (
        <HeroControls
          slides={slides}
          active={index}
          seconds={seconds}
          running={!paused}
          paused={paused}
          onTogglePause={() => setPaused(p => !p)}
          onGo={go}
          onNext={next}
          onPrev={prev}
        />
      ) : (
        <div className="absolute bottom-6 left-1/2 hidden h-12 w-px -translate-x-1/2 overflow-hidden bg-ivory/15 sm:block" aria-hidden="true">
          <span className="block h-full w-full animate-scroll-cue bg-ivory/80" />
        </div>
      )}
    </section>
  );
}

/** One <h1> per page: the first slide's heading is the h1, later slides use a visually identical h2. */
function SlideHeading({ first, style, children }) {
  const Tag = first ? 'h1' : 'h2';
  return (
    <Tag className="display text-[3.4rem] leading-[0.95] sm:text-7xl lg:text-[6.6rem] animate-fade-up" style={style}>
      {children}
    </Tag>
  );
}

/** Counter, progress bars, play/pause and arrows. Owns the autoplay timer so only it re-renders. */
function HeroControls({ slides, active, seconds, running, paused, onTogglePause, onGo, onNext, onPrev }) {
  const [elapsed, setElapsed] = useState(0);
  const pad = n => String(n).padStart(2, '0');

  const elapsedRef = useRef(0);
  const nextRef = useRef(onNext);
  nextRef.current = onNext;

  // A new slide (auto or manual) always starts its timer from zero.
  useEffect(() => { elapsedRef.current = 0; setElapsed(0); }, [active]);

  // Advance from inside the tick so a slide change can never fire twice.
  useEffect(() => {
    if (!running) return undefined;
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      if (!document.hidden) {
        elapsedRef.current += now - last;
        if (elapsedRef.current >= seconds * 1000) {
          elapsedRef.current = 0;
          nextRef.current();
        }
        setElapsed(elapsedRef.current);
      }
      last = now;
    }, 80);
    return () => clearInterval(id);
  }, [running, active, seconds]);

  const progress = Math.min(1, elapsed / (seconds * 1000));
  const iconBtn = 'grid h-10 w-10 place-items-center rounded-full text-ivory/90 transition-colors hover:bg-ivory/10 hover:text-ivory';

  return (
    <div className="absolute inset-x-0 bottom-0 z-10">
      <div className="wrap flex items-center gap-4 pb-8 sm:gap-5 sm:pb-10">
        <span className="font-display text-sm tabular-nums text-ivory/80" aria-hidden="true">
          {pad(active + 1)} <span className="text-ivory/40">/ {pad(slides.length)}</span>
        </span>

        <div className="flex flex-1 items-center gap-2 sm:max-w-md" role="tablist" aria-label="Choose slide">
          {slides.map((sl, i) => (
            <button
              key={sl.id}
              type="button"
              role="tab"
              aria-selected={i === active}
              aria-label={`Slide ${i + 1}${sl.heading ? `: ${sl.heading}` : ''}`}
              onClick={() => onGo(i)}
              className="group relative h-6 flex-1"
            >
              <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-ivory/25 transition-colors group-hover:bg-ivory/50" />
              <span
                className="absolute left-0 top-1/2 h-[2px] -translate-y-1/2 bg-gold-soft"
                style={{ width: i < active ? '100%' : i === active ? `${progress * 100}%` : '0%' }}
              />
            </button>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-1">
          <button type="button" onClick={onTogglePause} aria-label={paused ? 'Play slideshow' : 'Pause slideshow'} className={iconBtn}>
            {paused ? <Play size={15} strokeWidth={1.5} /> : <Pause size={15} strokeWidth={1.5} />}
          </button>
          <button type="button" onClick={onPrev} aria-label="Previous slide" className={`${iconBtn} hidden border border-ivory/30 sm:grid`}>
            <ChevronLeft size={17} strokeWidth={1.5} />
          </button>
          <button type="button" onClick={onNext} aria-label="Next slide" className={`${iconBtn} hidden border border-ivory/30 sm:grid`}>
            <ChevronRight size={17} strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </div>
  );
}
