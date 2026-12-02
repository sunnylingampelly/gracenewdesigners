import { useState, useRef, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowUp, ArrowDown, Pencil, Trash2, Plus, Upload, Image as ImageIcon, X, Check, AlertCircle, Eye, EyeOff, Images,
} from 'lucide-react';
import { heroSlidesApi } from '../../api/client';
import { storageUrl, useSite, useStoreCategories, OCCASIONS } from '../../lib/site';
import { compressImage } from '../../lib/image';

const MAX_SLIDES = 10;

const EMPTY = {
  badge: '', heading: '', heading_accent: '', subheading: '',
  cta_label: 'View Collections', cta_link: '/collections',
  cta2_label: '', cta2_link: '',
};

const errorMessage = err => {
  if (err?.response?.status === 413) return 'Photo is too large for the server upload limit.';
  const errors = err?.response?.data?.errors;
  if (errors) return Object.values(errors).flat()[0];
  return err?.response?.data?.message ?? 'Something went wrong — please try again.';
};

const input = 'w-full border border-hair rounded-lg px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-gold/30 focus:border-gold bg-ivory';

/** Every place a button can send people, in plain words. */
function useLinkOptions() {
  const site = useSite();
  const { data: categories = [] } = useStoreCategories();
  return useMemo(() => [
    { group: 'Pages', items: [
      { value: '/collections', label: 'All collections' },
      { value: '/', label: 'Home page' },
    ] },
    { group: 'Category', items: categories.map(c => ({ value: `/collections?category=${c.id}`, label: c.name })) },
    { group: 'Occasion', items: OCCASIONS.map(o => ({ value: `/collections?occasion=${o}`, label: o.replace('-', ' ').replace(/^\w/, ch => ch.toUpperCase()) })) },
    { group: 'Contact', items: [
      { value: site.telHref, label: `Call ${site.phoneDisplay}` },
      { value: site.waLink(), label: 'WhatsApp chat' },
    ] },
  ], [categories, site.telHref, site.phoneDisplay, site.waLink]);
}

function LinkPicker({ value, onChange, options }) {
  const known = options.some(g => g.items.some(i => i.value === value));
  const [custom, setCustom] = useState(Boolean(value) && !known);
  useEffect(() => { if (value && !known) setCustom(true); }, [value, known]);

  return (
    <div className="space-y-2">
      <select
        className={input}
        value={custom ? '__custom' : (value || '')}
        onChange={e => {
          if (e.target.value === '__custom') { setCustom(true); return; }
          setCustom(false);
          onChange(e.target.value);
        }}
      >
        <option value="">— Choose where the button goes —</option>
        {options.map(g => g.items.length > 0 && (
          <optgroup key={g.group} label={g.group}>
            {g.items.map(i => <option key={i.value} value={i.value}>{i.label}</option>)}
          </optgroup>
        ))}
        <option value="__custom">Custom link…</option>
      </select>
      {custom && (
        <input
          className={input}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder="/products/royal-sherwani  or  https://…"
        />
      )}
    </div>
  );
}

function PhotoInput({ label, hint, current, file, onFile, onRemove, required }) {
  const ref = useRef();
  const [blob, setBlob] = useState(null);
  useEffect(() => {
    if (!(file instanceof File)) { setBlob(null); return undefined; }
    const u = URL.createObjectURL(file);
    setBlob(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  const src = blob || (file === null ? null : storageUrl(current));

  return (
    <div>
      <p className="text-xs font-medium text-ink mb-1.5">{label}{required && <span className="text-red-600"> *</span>}</p>
      <div className="flex items-start gap-3">
        <div className="w-36 aspect-[16/10] rounded-lg border border-hair bg-ivory overflow-hidden grid place-items-center shrink-0">
          {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : <ImageIcon size={20} className="text-stone" />}
        </div>
        <div className="flex flex-col gap-2">
          <button type="button" onClick={() => ref.current?.click()}
            className="flex items-center gap-2 px-3 py-1.5 text-xs border border-hair rounded-lg text-peacock hover:bg-ivory">
            <Upload size={13} /> {src ? 'Change photo' : 'Choose photo'}
          </button>
          {onRemove && src && (
            <button type="button" onClick={onRemove}
              className="flex items-center gap-2 px-3 py-1.5 text-xs border border-red-200 rounded-lg text-red-600 hover:bg-red-50">
              <X size={13} /> Remove
            </button>
          )}
          {hint && <p className="text-[11px] text-stone max-w-[14rem]">{hint}</p>}
        </div>
        <input ref={ref} type="file" accept="image/*" className="hidden"
          onChange={async e => { const f = e.target.files[0]; e.target.value = ''; if (f) onFile(await compressImage(f, 2400)); }} />
      </div>
    </div>
  );
}

function SlideForm({ slide, onCancel, onSaved }) {
  const isNew = !slide?.id;
  const [form, setForm] = useState(() => ({ ...EMPTY, ...(slide ? pick(slide) : {}) }));
  const [image, setImage] = useState(undefined);          // File = replace
  const [imageMobile, setImageMobile] = useState(undefined); // File = replace, null = remove
  const [error, setError] = useState('');
  const linkOptions = useLinkOptions();
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const save = useMutation({
    mutationFn: () => {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v ?? ''));
      if (image instanceof File) fd.append('image', image);
      if (imageMobile instanceof File) fd.append('image_mobile', imageMobile);
      if (imageMobile === null) fd.append('remove_image_mobile', '1');
      return isNew ? heroSlidesApi.create(fd) : heroSlidesApi.update(slide.id, fd);
    },
    onSuccess: onSaved,
    onError: err => setError(errorMessage(err)),
  });

  const submit = e => {
    e.preventDefault();
    setError('');
    if (isNew && !(image instanceof File)) { setError('Please choose a photo for this slide.'); return; }
    if (form.cta_label && !form.cta_link) { setError('Choose where the first button should go.'); return; }
    if (form.cta2_label && !form.cta2_link) { setError('Choose where the second button should go.'); return; }
    save.mutate();
  };

  return (
    <form onSubmit={submit} className="space-y-5 p-5 bg-ivory/40">
      <div className="grid gap-5 sm:grid-cols-2">
        <PhotoInput label="Photo (desktop)" required={isNew} hint="Landscape, at least 1920 px wide."
          current={slide?.image} file={image} onFile={setImage} />
        <PhotoInput label="Photo for phones (optional)" hint="Portrait crop. If empty, the desktop photo is used."
          current={slide?.image_mobile} file={imageMobile} onFile={setImageMobile}
          onRemove={() => setImageMobile(null)} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Small text above heading" hint="e.g. Wedding Season 2026">
          <input className={input} value={form.badge} onChange={e => set('badge', e.target.value)} maxLength={120} />
        </Field>
        <div className="hidden sm:block" />
        <Field label="Heading" hint="First line, e.g. Dressed for">
          <input className={input} value={form.heading} onChange={e => set('heading', e.target.value)} maxLength={120} />
        </Field>
        <Field label="Heading — second line (italic accent)" hint="e.g. every occasion">
          <input className={input} value={form.heading_accent} onChange={e => set('heading_accent', e.target.value)} maxLength={120} />
        </Field>
      </div>

      <Field label="Subheading">
        <textarea rows={2} className={`${input} resize-y`} value={form.subheading} onChange={e => set('subheading', e.target.value)} maxLength={400} />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <fieldset className="space-y-3 rounded-lg border border-hair bg-white p-4">
          <legend className="px-1 text-xs font-semibold text-ink">Main button</legend>
          <Field label="Button text" hint="Leave empty to hide the button">
            <input className={input} value={form.cta_label} onChange={e => set('cta_label', e.target.value)} maxLength={60} />
          </Field>
          <Field label="Goes to">
            <LinkPicker value={form.cta_link} onChange={v => set('cta_link', v)} options={linkOptions} />
          </Field>
        </fieldset>
        <fieldset className="space-y-3 rounded-lg border border-hair bg-white p-4">
          <legend className="px-1 text-xs font-semibold text-ink">Second button (optional)</legend>
          <Field label="Button text" hint="e.g. Call Us — leave empty to hide">
            <input className={input} value={form.cta2_label} onChange={e => set('cta2_label', e.target.value)} maxLength={60} />
          </Field>
          <Field label="Goes to">
            <LinkPicker value={form.cta2_link} onChange={v => set('cta2_link', v)} options={linkOptions} />
          </Field>
        </fieldset>
      </div>

      {error && (
        <p className="flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded-lg">
          <AlertCircle size={14} /> {error}
        </p>
      )}

      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="px-4 py-2 text-sm border border-hair rounded-lg text-stone hover:bg-white">Cancel</button>
        <button type="submit" disabled={save.isPending}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-ink text-white rounded-lg hover:bg-peacock-deep disabled:opacity-60">
          {save.isPending ? 'Saving…' : <><Check size={14} /> {isNew ? 'Add slide' : 'Save slide'}</>}
        </button>
      </div>
    </form>
  );
}

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-ink mb-1">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-stone mt-1">{hint}</span>}
    </label>
  );
}

const pick = s => Object.fromEntries(Object.keys(EMPTY).map(k => [k, s[k] ?? '']));

export default function HeroSlidesManager() {
  const qc = useQueryClient();
  const bulkRef = useRef();
  const [editing, setEditing] = useState(null); // slide id | 'new' | null
  const [notice, setNotice] = useState(null);   // { type, text }
  const [bulkProgress, setBulkProgress] = useState(null);

  const { data: slides = [], isLoading } = useQuery({
    queryKey: ['hero-slides'],
    queryFn: () => heroSlidesApi.list().then(r => r.data.data ?? []),
  });

  const flash = (type, text) => { setNotice({ type, text }); setTimeout(() => setNotice(null), type === 'error' ? 6000 : 2500); };
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['hero-slides'] });
    qc.invalidateQueries({ queryKey: ['public-hero-slides'] });
  };

  const toggle = useMutation({
    mutationFn: s => { const fd = new FormData(); fd.append('is_active', s.is_active ? '0' : '1'); return heroSlidesApi.update(s.id, fd); },
    onSuccess: refresh,
    onError: e => flash('error', errorMessage(e)),
  });
  const remove = useMutation({
    mutationFn: id => heroSlidesApi.remove(id),
    onSuccess: () => { refresh(); flash('success', 'Slide deleted'); },
    onError: e => flash('error', errorMessage(e)),
  });
  const reorder = useMutation({
    mutationFn: ids => heroSlidesApi.reorder(ids),
    onMutate: ids => {
      const byId = Object.fromEntries(slides.map(s => [s.id, s]));
      qc.setQueryData(['hero-slides'], ids.map(id => byId[id]));
    },
    onSettled: refresh,
    onError: e => flash('error', errorMessage(e)),
  });

  const move = (i, dir) => {
    const ids = slides.map(s => s.id);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    reorder.mutate(ids);
  };

  /** Upload several photos at once — one slide per photo, text added afterwards. */
  const bulkUpload = async files => {
    const room = MAX_SLIDES - slides.length;
    const list = Array.from(files).slice(0, room);
    if (!list.length) { flash('error', `You can have up to ${MAX_SLIDES} slides.`); return; }
    let done = 0;
    let failed = 0;
    setBulkProgress({ done, total: list.length });
    for (const f of list) {
      try {
        const fd = new FormData();
        fd.append('image', await compressImage(f, 2400));
        Object.entries(EMPTY).forEach(([k, v]) => fd.append(k, v));
        await heroSlidesApi.create(fd);
      } catch { failed += 1; }
      done += 1;
      setBulkProgress({ done, total: list.length });
    }
    setBulkProgress(null);
    refresh();
    const skipped = files.length - list.length;
    if (failed || skipped) {
      flash('error', `${list.length - failed} slide(s) added.${failed ? ` ${failed} failed.` : ''}${skipped ? ` ${skipped} skipped — limit is ${MAX_SLIDES}.` : ''}`);
    } else {
      flash('success', `${list.length} slide(s) added — click Edit on each to set its heading and buttons.`);
    }
  };

  const full = slides.length >= MAX_SLIDES;
  const activeCount = slides.filter(s => s.is_active).length;

  return (
    <div className="bg-white border border-hair rounded-xl overflow-hidden">
      <div className="px-5 py-4 border-b border-hair flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-sm font-semibold text-ink flex items-center gap-2"><Images size={15} /> Hero Slides</h2>
          <p className="text-xs text-stone mt-0.5 max-w-md">
            Each photo gets its own heading, subheading and buttons. With 2+ visible slides the homepage shows a slideshow.
            {slides.length === 0 && ' With no slides, the single hero below is shown.'}
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" disabled={full || Boolean(bulkProgress)} onClick={() => bulkRef.current?.click()}
            className="flex items-center gap-2 px-3 py-2 text-xs border border-hair rounded-lg text-peacock hover:bg-ivory disabled:opacity-50">
            <Upload size={13} /> {bulkProgress ? `Uploading ${bulkProgress.done}/${bulkProgress.total}…` : 'Upload several photos'}
          </button>
          <button type="button" disabled={full || editing === 'new'} onClick={() => setEditing('new')}
            className="flex items-center gap-2 px-3 py-2 text-xs font-medium bg-ink text-white rounded-lg hover:bg-peacock-deep disabled:opacity-50">
            <Plus size={13} /> Add slide
          </button>
          <input ref={bulkRef} type="file" accept="image/*" multiple className="hidden"
            onChange={e => { const f = e.target.files; if (f?.length) bulkUpload(Array.from(f)); e.target.value = ''; }} />
        </div>
      </div>

      {notice && (
        <div className={`mx-5 mt-4 flex items-center gap-2 text-sm px-3 py-2 rounded-lg border ${notice.type === 'error' ? 'text-red-700 bg-red-50 border-red-200' : 'text-green-700 bg-green-50 border-green-200'}`}>
          {notice.type === 'error' ? <AlertCircle size={14} /> : <Check size={14} />} {notice.text}
        </div>
      )}

      {editing === 'new' && (
        <div className="border-b border-hair">
          <SlideForm onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); refresh(); flash('success', 'Slide added'); }} />
        </div>
      )}

      {isLoading ? (
        <p className="p-6 text-center text-sm text-stone">Loading slides…</p>
      ) : slides.length === 0 && editing !== 'new' ? (
        <p className="p-6 text-center text-sm text-stone">No slides yet. Add one, or upload several photos at once.</p>
      ) : (
        <ul className="divide-y divide-hair">
          {slides.map((s, i) => (
            <li key={s.id}>
              <div className={`flex items-center gap-3 px-5 py-3 ${s.is_active ? '' : 'opacity-60'}`}>
                <span className="w-5 text-xs text-stone tabular-nums">{i + 1}</span>
                <img src={storageUrl(s.image)} alt="" className="w-24 aspect-[16/10] object-cover rounded-md border border-hair shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink truncate">
                    {[s.heading, s.heading_accent].filter(Boolean).join(' ') || <span className="italic text-stone">No heading yet</span>}
                  </p>
                  <p className="text-xs text-stone truncate">
                    {s.cta_label ? `${s.cta_label} → ${s.cta_link}` : 'No button'}
                    {s.cta2_label ? ` · ${s.cta2_label} → ${s.cta2_link}` : ''}
                  </p>
                  {!s.is_active && <p className="text-[11px] text-amber-700">Hidden from website</p>}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <IconBtn label="Move up" disabled={i === 0 || reorder.isPending} onClick={() => move(i, -1)}><ArrowUp size={14} /></IconBtn>
                  <IconBtn label="Move down" disabled={i === slides.length - 1 || reorder.isPending} onClick={() => move(i, 1)}><ArrowDown size={14} /></IconBtn>
                  <IconBtn label={s.is_active ? 'Hide from website' : 'Show on website'} onClick={() => toggle.mutate(s)}>
                    {s.is_active ? <Eye size={14} /> : <EyeOff size={14} />}
                  </IconBtn>
                  <IconBtn label="Edit" onClick={() => setEditing(editing === s.id ? null : s.id)}><Pencil size={14} /></IconBtn>
                  <IconBtn label="Delete" danger onClick={() => { if (window.confirm('Delete this slide and its photos?')) remove.mutate(s.id); }}>
                    <Trash2 size={14} />
                  </IconBtn>
                </div>
              </div>
              {editing === s.id && (
                <div className="border-t border-hair">
                  <SlideForm slide={s} onCancel={() => setEditing(null)}
                    onSaved={() => { setEditing(null); refresh(); flash('success', 'Slide saved'); }} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="px-5 py-2.5 bg-ivory border-t border-hair text-xs text-stone">
        {slides.length}/{MAX_SLIDES} slides · {activeCount} visible on the website · Slide speed is set below.
      </div>
    </div>
  );
}

function IconBtn({ label, onClick, disabled, danger, children }) {
  return (
    <button type="button" title={label} aria-label={label} onClick={onClick} disabled={disabled}
      className={`grid h-8 w-8 place-items-center rounded-lg border border-hair transition-colors disabled:opacity-30 ${danger ? 'text-red-600 hover:bg-red-50' : 'text-stone hover:bg-ivory hover:text-peacock'}`}>
      {children}
    </button>
  );
}
