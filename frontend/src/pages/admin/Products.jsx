import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { productsApi, categoriesApi } from '../../api/client';
import { storageUrl, OCCASIONS } from '../../lib/site';
import {
  Plus, Edit, Eye, EyeOff, Upload, Trash2, Star, Search, ImageOff,
  ChevronLeft, ChevronRight, CheckCircle2, X, Loader2,
} from 'lucide-react';

const STATUS = {
  published: 'bg-green-100 text-green-700',
  draft:     'bg-gray-100 text-gray-500',
  archived:  'bg-red-50 text-red-500',
};

const errMsg = (err, fallback) =>
  err?.response?.status === 413
    ? 'File too large for the server upload limit (nginx client_max_body_size / PHP upload_max_filesize).'
    : err?.response?.data?.message ?? fallback;

const money = v => (v == null || v === '' ? null : `₹${Number(v).toLocaleString('en-IN')}`);

/* ───────────────────────────── List page ───────────────────────────── */

export default function Products() {
  const [filters, setFilters] = useState({ status: '', category_id: '', search: '', page: 1 });
  const [searchInput, setSearchInput] = useState('');
  const [form, setForm] = useState(null); // { product, tab } | null
  const qc = useQueryClient();

  // Debounce search so the API isn't hit on every keystroke
  useEffect(() => {
    const t = setTimeout(() => setFilters(p => (p.search === searchInput ? p : { ...p, search: searchInput, page: 1 })), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['products', filters],
    queryFn:  () => productsApi.list(filters).then(r => r.data),
    placeholderData: keepPreviousData,
  });

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn:  () => categoriesApi.list().then(r => r.data),
  });
  const catList = Array.isArray(categories) ? categories : (categories?.data ?? []);

  const toggleStatus = useMutation({
    mutationFn: ({ id, status }) => productsApi.update(id, { status }),
    onSuccess:  () => qc.invalidateQueries({ queryKey: ['products'] }),
  });

  const remove = useMutation({
    mutationFn: id => productsApi.remove(id),
    onSuccess:  () => qc.invalidateQueries({ queryKey: ['products'] }),
    onError:    err => alert(errMsg(err, 'Delete failed')),
  });

  const products = data?.data ?? [];
  const setF = (k, v) => setFilters(p => ({ ...p, [k]: v, page: 1 }));
  const openNew = () => setForm({ product: null, tab: 'details' });

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-xl font-semibold">Catalogue</h1>
          {data?.total != null && <p className="text-xs text-gray-400">{data.total} product{data.total !== 1 ? 's' : ''}</p>}
        </div>
        <button onClick={openNew} className="btn-primary flex items-center gap-2">
          <Plus size={16} /> New Product
        </button>
      </div>

      <div className="flex gap-3 flex-wrap items-center">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input className="input w-56 text-sm pl-8" placeholder="Search name…"
            value={searchInput} onChange={e => setSearchInput(e.target.value)} />
        </div>
        <select className="input w-36 text-sm" value={filters.status} onChange={e => setF('status', e.target.value)}>
          <option value="">All statuses</option>
          {['draft', 'published', 'archived'].map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className="input w-44 text-sm" value={filters.category_id} onChange={e => setF('category_id', e.target.value)}>
          <option value="">All categories</option>
          {catList.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {isFetching && !isLoading && <Loader2 size={16} className="animate-spin text-gray-400" />}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="card animate-pulse space-y-3">
              <div className="aspect-[4/5] bg-gray-100 rounded" />
              <div className="h-3 bg-gray-100 rounded w-3/4" />
              <div className="h-3 bg-gray-100 rounded w-1/2" />
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="card py-16 text-center text-gray-400 space-y-3">
          <p>No products found.</p>
          <button onClick={openNew} className="btn-primary inline-flex items-center gap-2">
            <Plus size={16} /> Add a product
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {products.map(p => {
            const prices = (p.variants ?? []).map(v => Number(v.selling_price)).filter(Boolean);
            const min = prices.length ? Math.min(...prices) : null;
            const max = prices.length ? Math.max(...prices) : null;
            return (
              <div key={p.id} className="card !p-3 flex flex-col gap-2">
                <button onClick={() => setForm({ product: p, tab: 'photos' })}
                  className="aspect-[4/5] bg-gray-100 rounded overflow-hidden flex items-center justify-center text-gray-300 text-xs relative group"
                  title="Manage photos">
                  <Thumb path={p.primary_image?.path} alt={p.name} />
                  <span className="absolute inset-x-0 bottom-0 bg-black/50 text-white text-xs py-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    Manage photos
                  </span>
                </button>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium text-sm leading-tight line-clamp-2">{p.name}</p>
                    <span className={`badge shrink-0 ${STATUS[p.status]}`}>{p.status}</span>
                  </div>
                  <p className="text-xs text-gray-400 mt-1 truncate">
                    {p.category?.name ?? 'No category'} · {p.variants?.length ?? 0} size{p.variants?.length !== 1 ? 's' : ''}
                  </p>
                  <p className="text-xs text-gray-600 mt-0.5">
                    {min == null
                      ? <button className="text-amber-600 underline" onClick={() => setForm({ product: p, tab: 'sizes' })}>Add sizes & price</button>
                      : min === max ? money(min) : `${money(min)} – ${money(max)}`}
                  </p>
                </div>
                <div className="flex items-center gap-1 border-t border-gray-100 pt-2">
                  <button onClick={() => setForm({ product: p, tab: 'details' })}
                    className="btn btn-secondary py-1 px-2 text-xs flex items-center gap-1"><Edit size={12} /> Edit</button>
                  <button
                    onClick={() => toggleStatus.mutate({ id: p.id, status: p.status === 'published' ? 'draft' : 'published' })}
                    className="btn btn-secondary py-1 px-2 text-xs flex items-center gap-1"
                    title={p.status === 'published' ? 'Hide from website' : 'Show on website'}>
                    {p.status === 'published' ? <><EyeOff size={12} /> Hide</> : <><Eye size={12} /> Publish</>}
                  </button>
                  <button
                    onClick={() => { if (confirm(`Delete "${p.name}"?`)) remove.mutate(p.id); }}
                    className="ml-auto p-1.5 text-gray-400 hover:text-red-500 rounded" title="Delete">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {data?.last_page > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <button disabled={filters.page <= 1} onClick={() => setFilters(p => ({ ...p, page: p.page - 1 }))}
            className="btn-secondary py-1 px-2 disabled:opacity-40"><ChevronLeft size={16} /></button>
          <span className="text-sm text-gray-500">Page {data.current_page} of {data.last_page}</span>
          <button disabled={filters.page >= data.last_page} onClick={() => setFilters(p => ({ ...p, page: p.page + 1 }))}
            className="btn-secondary py-1 px-2 disabled:opacity-40"><ChevronRight size={16} /></button>
        </div>
      )}

      {form && (
        <ProductForm
          product={form.product}
          initialTab={form.tab}
          categories={catList}
          onClose={() => { setForm(null); qc.invalidateQueries({ queryKey: ['products'] }); }}
        />
      )}
    </div>
  );
}

/** Image with a visible fallback when the file can't be loaded (e.g. storage link missing on server). */
function Thumb({ path, alt }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [path]);
  if (!path) return <span>No image</span>;
  if (broken) return (
    <span className="flex flex-col items-center gap-1 text-red-400 px-2 text-center">
      <ImageOff size={20} /> Image not reachable
    </span>
  );
  return <img src={storageUrl(path)} alt={alt} loading="lazy" decoding="async"
    className="w-full h-full object-cover" onError={() => setBroken(true)} />;
}

/* ───────────────────────────── Product modal ───────────────────────────── */

const TABS = [
  { key: 'details', label: '1. Details' },
  { key: 'photos',  label: '2. Photos' },
  { key: 'sizes',   label: '3. Sizes & Prices' },
];

function ProductForm({ product, initialTab, categories, onClose }) {
  const qc = useQueryClient();
  const [savedId, setSavedId] = useState(product?.id ?? null);
  const [tab, setTab] = useState(product ? initialTab : 'details');
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState({
    name:        product?.name ?? '',
    category_id: product?.category_id ?? '',
    description: product?.description ?? '',
    fabric:      product?.fabric ?? '',
    occasion:    product?.occasion ?? '',
    status:      product?.status ?? 'published',
    show_price:  !!product?.show_price,
  });

  const mutation = useMutation({
    mutationFn: data => savedId ? productsApi.update(savedId, data) : productsApi.create(data),
    onSuccess: res => {
      qc.invalidateQueries({ queryKey: ['products'] });
      if (!savedId) {
        // New product: keep the window open and go straight to photos
        setSavedId(res.data.id);
        setTab('photos');
        setNotice('Product created. Now add photos, then sizes & prices.');
      } else {
        setNotice('Changes saved.');
      }
    },
  });

  const fieldErrors = mutation.error?.response?.data?.errors ?? {};
  const fe = k => fieldErrors[k]?.[0];

  const F = field => ({
    value:    form[field],
    onChange: e => setForm(p => ({ ...p, [field]: e.target.value })),
  });

  function submit(e) {
    e.preventDefault();
    setNotice('');
    mutation.mutate(form);
  }

  useEffect(() => {
    const onKey = e => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-2 sm:p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-3xl max-h-[95vh] flex flex-col">
        <div className="flex items-center justify-between px-6 pt-5 shrink-0">
          <h2 className="font-semibold text-lg truncate">{savedId ? (form.name || 'Edit Product') : 'New Product'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 p-1"><X size={20} /></button>
        </div>

        <div className="flex gap-1 px-6 pt-4 border-b border-gray-100 shrink-0 overflow-x-auto">
          {TABS.map(t => {
            const locked = !savedId && t.key !== 'details';
            return (
              <button key={t.key} disabled={locked} onClick={() => { setTab(t.key); setNotice(''); }}
                title={locked ? 'Save the product details first' : ''}
                className={`px-4 py-2 text-sm whitespace-nowrap border-b-2 -mb-px transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                  tab === t.key ? 'border-brand-500 text-brand-600 font-medium' : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}>
                {t.label}
              </button>
            );
          })}
        </div>

        {savedId && form.status !== 'published' && (
          <div className="mx-6 mt-4 flex items-center justify-between gap-3 text-sm text-amber-800 bg-amber-50 rounded px-3 py-2">
            <span>This product is <b>{form.status}</b> — it is <b>not visible</b> on the website.</span>
            <button type="button" disabled={mutation.isPending}
              onClick={() => { setForm(p => ({ ...p, status: 'published' })); mutation.mutate({ ...form, status: 'published' }); }}
              className="btn-primary py-1 px-3 text-xs shrink-0">Publish now</button>
          </div>
        )}

        {notice && (
          <div className="mx-6 mt-4 flex items-center gap-2 text-sm text-green-700 bg-green-50 rounded px-3 py-2">
            <CheckCircle2 size={16} /> {notice}
          </div>
        )}

        <div className="overflow-y-auto flex-1 px-6 py-5">
          {tab === 'details' && (
            <form onSubmit={submit} className="space-y-4">
              <div>
                <label className="label">Name *</label>
                <input className="input" {...F('name')} required autoFocus={!savedId} />
                {fe('name') && <p className="text-xs text-red-600 mt-1">{fe('name')}</p>}
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Category *</label>
                  <select className="input" {...F('category_id')} required>
                    <option value="">Select category</option>
                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                  {categories.length === 0 && (
                    <p className="text-xs text-amber-600 mt-1">
                      No categories yet. <Link to="/admin/categories" className="underline" onClick={onClose}>Create one first</Link>.
                    </p>
                  )}
                  {fe('category_id') && <p className="text-xs text-red-600 mt-1">{fe('category_id')}</p>}
                </div>
                <div>
                  <label className="label">Occasion</label>
                  <select className="input" {...F('occasion')}>
                    <option value="">— Any —</option>
                    {OCCASIONS.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                </div>
              </div>

              <div><label className="label">Description</label><textarea className="input" rows={3} {...F('description')} /></div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div><label className="label">Fabric</label><input className="input" {...F('fabric')} placeholder="e.g. Raw silk" /></div>
                <div>
                  <label className="label">Status</label>
                  <select className="input" {...F('status')}>
                    <option value="draft">Draft (hidden)</option>
                    <option value="published">Published (on website)</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={form.show_price}
                  onChange={e => setForm(p => ({ ...p, show_price: e.target.checked }))} />
                Show price on website
              </label>

              <div className="flex gap-3 pt-1 items-center">
                <button type="submit" disabled={mutation.isPending} className="btn-primary flex items-center gap-2">
                  {mutation.isPending && <Loader2 size={14} className="animate-spin" />}
                  {savedId ? 'Save Changes' : 'Create & Add Photos →'}
                </button>
                <button type="button" onClick={onClose} className="btn-secondary">{savedId ? 'Close' : 'Cancel'}</button>
              </div>
              {mutation.error && !Object.keys(fieldErrors).length && (
                <p className="text-red-600 text-sm">{errMsg(mutation.error, 'Save failed')}</p>
              )}
            </form>
          )}

          {tab === 'photos' && savedId && <ImageManager productId={savedId} onNext={() => setTab('sizes')} />}
          {tab === 'sizes'  && savedId && <VariantManager productId={savedId} onDone={onClose} />}
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────────── Photos ───────────────────────────── */

/** Shrink large photos in the browser before upload: faster uploads, faster site, avoids server size limits. */
async function compressImage(file, maxSide = 1800, quality = 0.85) {
  if (!file.type.startsWith('image/') || file.type === 'image/gif' || file.type === 'image/svg+xml') return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 1.5 * 1024 * 1024) return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(res => canvas.toBlob(res, 'image/jpeg', quality));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file; // e.g. a format the browser can't decode — let the server decide
  }
}

function ImageManager({ productId, onNext }) {
  const qc = useQueryClient();
  const fileRef = useRef();
  const [progress, setProgress] = useState(null); // { done, total }
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);

  const { data: product, isLoading } = useQuery({
    queryKey: ['product-detail', productId],
    queryFn:  () => productsApi.get(productId).then(r => r.data),
  });
  const images = product?.images ?? [];

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['product-detail', productId] });
    qc.invalidateQueries({ queryKey: ['products'] });
  };

  const deleteMutation = useMutation({
    mutationFn: imgId => productsApi.deleteImage(productId, imgId),
    onSuccess:  refresh,
    onError:    err => setError(errMsg(err, 'Delete failed')),
  });

  const setPrimaryMutation = useMutation({
    mutationFn: imgId => productsApi.setPrimaryImage(productId, imgId),
    onSuccess:  refresh,
    onError:    err => setError(errMsg(err, 'Failed to set cover photo')),
  });

  async function uploadFiles(fileList) {
    const files = [...fileList].filter(f => f.type.startsWith('image/'));
    if (!files.length) return;
    setError('');
    setProgress({ done: 0, total: files.length });
    const failures = [];
    let hasPrimary = images.some(i => i.is_primary);
    for (let i = 0; i < files.length; i++) {
      try {
        const fd = new FormData();
        fd.append('image', await compressImage(files[i]));
        fd.append('is_primary', hasPrimary ? '0' : '1');
        await productsApi.uploadImage(productId, fd);
        hasPrimary = true;
      } catch (err) {
        failures.push(`${files[i].name}: ${errMsg(err, 'upload failed')}`);
      }
      setProgress({ done: i + 1, total: files.length });
    }
    setProgress(null);
    if (fileRef.current) fileRef.current.value = '';
    if (failures.length) setError(failures.join('\n'));
    refresh();
  }

  if (isLoading) return <div className="text-gray-400 text-sm">Loading photos…</div>;

  return (
    <div className="space-y-4">
      <label
        onDragOver={e => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={e => { e.preventDefault(); setDragging(false); uploadFiles(e.dataTransfer.files); }}
        className={`border-2 border-dashed rounded-lg py-8 flex flex-col items-center gap-2 cursor-pointer transition-colors ${
          dragging ? 'border-brand-500 bg-brand-50' : 'border-gray-200 hover:border-gray-300'
        } ${progress ? 'pointer-events-none opacity-70' : ''}`}>
        {progress
          ? <><Loader2 size={28} className="animate-spin text-brand-500" /><p className="text-sm text-gray-600">Uploading {progress.done} of {progress.total}…</p></>
          : <><Upload size={28} strokeWidth={1.5} className="text-gray-400" />
              <p className="text-sm text-gray-600"><span className="text-brand-600 font-medium">Click to choose photos</span> or drag them here</p>
              <p className="text-xs text-gray-400">Select several at once. Large photos are resized automatically.</p></>}
        <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={e => uploadFiles(e.target.files)} />
      </label>

      {error && <p className="text-red-600 text-sm whitespace-pre-line">{error}</p>}

      {images.length > 0 && (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
          {images.map(img => (
            <div key={img.id} className="relative group rounded-lg overflow-hidden border border-gray-200 aspect-square bg-gray-50 flex items-center justify-center text-xs">
              <Thumb path={img.path} alt="" />
              {img.is_primary && (
                <span className="absolute top-1.5 left-1.5 bg-amber-500 text-white text-xs px-1.5 py-0.5 rounded flex items-center gap-1">
                  <Star size={10} fill="white" /> Cover
                </span>
              )}
              <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1 p-1.5 bg-gradient-to-t from-black/60 to-transparent sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                {!img.is_primary && (
                  <button onClick={() => setPrimaryMutation.mutate(img.id)}
                    className="bg-white/90 text-amber-600 rounded p-1.5 hover:bg-white" title="Make cover photo">
                    <Star size={14} />
                  </button>
                )}
                <button onClick={() => { if (confirm('Delete this photo?')) deleteMutation.mutate(img.id); }}
                  className="bg-white/90 text-red-600 rounded p-1.5 hover:bg-white" title="Delete photo">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between gap-3 pt-2 flex-wrap">
        <p className="text-xs text-gray-400">{images.length} photo{images.length !== 1 ? 's' : ''} · the ★ cover photo is shown first on the website.</p>
        <button onClick={onNext} className="btn-primary text-sm">Next: Sizes & Prices →</button>
      </div>
    </div>
  );
}

/* ───────────────────────────── Sizes & prices ───────────────────────────── */

const SIZE_PRESETS = ['36', '38', '40', '42', '44', '46', 'S', 'M', 'L', 'XL', 'XXL', 'Free'];

function VariantManager({ productId, onDone }) {
  const qc = useQueryClient();
  const [error, setError] = useState('');
  const [draft, setDraft] = useState({ size: '', color: '', selling_price: '', cost_price: '' });

  const { data: product, isLoading } = useQuery({
    queryKey: ['product-detail', productId],
    queryFn:  () => productsApi.get(productId).then(r => r.data),
  });
  const variants = product?.variants ?? [];

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['product-detail', productId] });
    qc.invalidateQueries({ queryKey: ['products'] });
  };

  const makeSku = (size, color) =>
    [`GND${productId}`, size, color].filter(Boolean).join('-').toUpperCase().replace(/[^A-Z0-9-]/g, '')
      + '-' + Math.random().toString(36).slice(2, 6).toUpperCase();

  const add = useMutation({
    mutationFn: d => productsApi.addVariant(productId, {
      sku:           makeSku(d.size, d.color),
      size:          d.size || null,
      color:         d.color || null,
      selling_price: d.selling_price === '' ? null : d.selling_price,
      cost_price:    d.cost_price === '' ? null : d.cost_price,
    }),
    onSuccess: () => { setDraft(p => ({ ...p, size: '', color: '' })); setError(''); refresh(); },
    onError:   err => setError(errMsg(err, 'Could not add size')),
  });

  const update = useMutation({
    mutationFn: ({ id, ...d }) => productsApi.updateVariant(productId, id, d),
    onSuccess: refresh,
    onError:   err => setError(errMsg(err, 'Could not update')),
  });

  const remove = useMutation({
    mutationFn: id => productsApi.deleteVariant(productId, id),
    onSuccess: refresh,
    onError:   err => setError(errMsg(err, 'Could not delete')),
  });

  if (isLoading) return <div className="text-gray-400 text-sm">Loading…</div>;

  // Cost price is stripped by the API for users without permission — hide the column then.
  const hasCost = variants.length === 0 || variants.some(v => 'cost_price' in v);
  const cols = ['size', 'color', 'selling_price', ...(hasCost ? ['cost_price'] : [])];

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-500">Add each size you offer with its price. Edits save automatically when you leave a field.</p>

      {variants.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-gray-500 uppercase tracking-wide border-b border-gray-100">
                <th className="py-2 pr-2">Size</th>
                <th className="py-2 pr-2">Colour</th>
                <th className="py-2 pr-2">Selling ₹</th>
                {hasCost && <th className="py-2 pr-2">Cost ₹</th>}
                <th />
              </tr>
            </thead>
            <tbody>
              {variants.map(v => (
                <tr key={v.id} className="border-b border-gray-50">
                  {cols.map(k => (
                    <td key={k} className="py-1.5 pr-2">
                      <input
                        className="input py-1"
                        type={k.endsWith('price') ? 'number' : 'text'}
                        min={k.endsWith('price') ? 0 : undefined}
                        defaultValue={v[k] ?? ''}
                        onBlur={e => {
                          const val = e.target.value === '' ? null : e.target.value;
                          if (String(val ?? '') !== String(v[k] ?? '')) update.mutate({ id: v.id, [k]: val });
                        }}
                      />
                    </td>
                  ))}
                  <td className="py-1.5 text-right">
                    <button onClick={() => { if (confirm('Remove this size?')) remove.mutate(v.id); }}
                      className="p-1.5 text-gray-400 hover:text-red-500" title="Remove"><Trash2 size={14} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <form onSubmit={e => { e.preventDefault(); add.mutate(draft); }} className="bg-gray-50 rounded-lg p-3 space-y-3">
        <p className="text-xs font-medium text-gray-600 uppercase tracking-wide">Add a size</p>
        <div className="flex flex-wrap gap-1.5">
          {SIZE_PRESETS.map(s => (
            <button type="button" key={s} onClick={() => setDraft(p => ({ ...p, size: s }))}
              className={`px-2.5 py-1 text-xs rounded border ${draft.size === s ? 'bg-brand-500 text-white border-brand-500' : 'bg-white border-gray-200 hover:border-gray-300'}`}>
              {s}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-end">
          <input className="input" placeholder="Size" value={draft.size} onChange={e => setDraft(p => ({ ...p, size: e.target.value }))} />
          <input className="input" placeholder="Colour (optional)" value={draft.color} onChange={e => setDraft(p => ({ ...p, color: e.target.value }))} />
          <input className="input" type="number" min="0" placeholder="Selling ₹" value={draft.selling_price} onChange={e => setDraft(p => ({ ...p, selling_price: e.target.value }))} />
          {hasCost
            ? <input className="input" type="number" min="0" placeholder="Cost ₹ (optional)" value={draft.cost_price} onChange={e => setDraft(p => ({ ...p, cost_price: e.target.value }))} />
            : <span />}
          <button type="submit" disabled={add.isPending} className="btn-primary flex items-center justify-center gap-1">
            {add.isPending ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Add
          </button>
        </div>
      </form>

      {error && <p className="text-red-600 text-sm">{error}</p>}

      <div className="flex justify-end pt-2">
        <button onClick={onDone} className="btn-primary">Done</button>
      </div>
    </div>
  );
}
