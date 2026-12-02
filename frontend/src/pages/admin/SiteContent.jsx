import { useState, useMemo, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { siteSettingsApi } from '../../api/client';
import { storageUrl } from '../../lib/site';
import { compressImage } from '../../lib/image';
import HeroSlidesManager from '../../components/admin/HeroSlidesManager';
import { Building, Phone, Image, Home, Package, Layout, Search, Settings, Upload, X, Check, AlertCircle, Shirt } from 'lucide-react';

const GROUPS = [
  { key: 'branding',    label: 'Branding',       icon: Building },
  { key: 'contact',     label: 'Contact & Hours', icon: Phone    },
  { key: 'hero',        label: 'Hero Section',    icon: Image    },
  { key: 'home',        label: 'Homepage',        icon: Home     },
  { key: 'collections', label: 'Collections',     icon: Package  },
  { key: 'product',     label: 'Product Page',    icon: Shirt    },
  { key: 'footer',      label: 'Footer',          icon: Layout   },
  { key: 'seo',         label: 'SEO & Meta',      icon: Search   },
  { key: 'general',     label: 'General',         icon: Settings },
];

function ImageField({ fieldKey, currentValue, draft, onFileChange, onClear }) {
  const fileRef = useRef();
  const [blobUrl, setBlobUrl] = useState(null);
  useEffect(() => {
    if (!(draft instanceof File)) { setBlobUrl(null); return; }
    const u = URL.createObjectURL(draft);
    setBlobUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [draft]);
  const previewSrc = draft instanceof File
    ? blobUrl
    : draft === '' || draft === 'DELETE'
      ? null
      : storageUrl(currentValue);

  return (
    <div className="flex items-start gap-3 flex-wrap">
      {previewSrc && (
        <img
          src={previewSrc}
          alt="preview"
          className="w-24 h-24 object-cover rounded-lg border border-hair"
        />
      )}
      {!previewSrc && (
        <div className="w-24 h-24 rounded-lg border-2 border-dashed border-hair flex items-center justify-center bg-ivory">
          <Image size={20} className="text-stone" />
        </div>
      )}
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex items-center gap-2 px-3 py-1.5 text-xs border border-hair rounded-lg text-peacock hover:bg-ivory transition-colors"
        >
          <Upload size={13} /> Upload Image
        </button>
        {(previewSrc || currentValue) && (
          <button
            type="button"
            onClick={onClear}
            className="flex items-center gap-2 px-3 py-1.5 text-xs border border-red-200 rounded-lg text-red-600 hover:bg-red-50 transition-colors"
          >
            <X size={13} /> Remove
          </button>
        )}
        {draft instanceof File && (
          <span className="text-xs text-amber-700">New image selected — click <b>Save Changes</b> below.</span>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={async e => { const f = e.target.files[0]; e.target.value = ''; if (f) onFileChange(await compressImage(f)); }}
        />
      </div>
    </div>
  );
}

function BooleanToggle({ value, onChange }) {
  const isOn = value === '1' || value === true || value === 1;
  return (
    <button
      type="button"
      onClick={() => onChange(isOn ? '0' : '1')}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
        isOn ? 'bg-ink' : 'bg-hair'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
          isOn ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

export default function SiteContent() {
  const [activeGroup, setActiveGroup] = useState('branding');
  const [drafts, setDrafts] = useState({});
  const [toast, setToast] = useState(null); // 'success' | 'error'
  const [errorText, setErrorText] = useState('');
  const qc = useQueryClient();

  const { data: settings = [], isLoading } = useQuery({
    queryKey: ['site-settings'],
    queryFn:  () => siteSettingsApi.get().then(r => r.data.data ?? r.data),
  });

  const settingsMap = useMemo(
    () => Object.fromEntries(settings.map(s => [s.key, s])),
    [settings]
  );

  const groupSettings = useMemo(
    () => settings.filter(s => s.group === activeGroup),
    [settings, activeGroup]
  );

  const val = key => key in drafts ? drafts[key] : (settingsMap[key]?.value ?? '');

  function setDraft(key, value) {
    setDrafts(prev => ({ ...prev, [key]: value }));
  }

  const saveMutation = useMutation({
    mutationFn: () => {
      const fd = new FormData();
      for (const s of groupSettings) {
        if (s.type === 'image') {
          const draft = drafts[s.key];
          if (draft instanceof File) {
            fd.append(`settings[${s.key}]`, draft);
          } else if (draft === '' || draft === 'DELETE') {
            fd.append(`settings[${s.key}]`, '');
          } else {
            fd.append(`settings[${s.key}]`, s.value ?? '');
          }
        } else {
          fd.append(`settings[${s.key}]`, val(s.key) ?? '');
        }
      }
      return siteSettingsApi.update(fd);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['site-settings'] });
      qc.invalidateQueries({ queryKey: ['public-settings'] });
      // Clear only drafts for this group
      setDrafts(prev => {
        const next = { ...prev };
        for (const s of groupSettings) delete next[s.key];
        return next;
      });
      setToast('success');
      setTimeout(() => setToast(null), 2500);
    },
    onError: err => {
      setErrorText(err.response?.status === 413
        ? 'Image is too large for the server upload limit.'
        : err.response?.data?.message ?? 'Save failed — try again');
      setToast('error');
      setTimeout(() => setToast(null), 6000);
    },
  });

  const hasDrafts = groupSettings.some(s => s.key in drafts);

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-3xl">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-semibold text-ink">Site Content</h1>
          <p className="text-xs text-stone mt-0.5">
            Control every piece of text and image shown on your website from here.
          </p>
        </div>
        {toast === 'success' && (
          <div className="flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-200 px-3 py-1.5 rounded-lg">
            <Check size={14} /> Saved successfully
          </div>
        )}
        {toast === 'error' && (
          <div className="flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 px-3 py-1.5 rounded-lg">
            <AlertCircle size={14} /> {errorText}
          </div>
        )}
      </div>

      {/* Group Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        {GROUPS.map(({ key, label, icon: Icon }) => {
          const active = activeGroup === key;
          return (
            <button
              key={key}
              onClick={() => setActiveGroup(key)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                active
                  ? 'bg-ink text-white shadow-sm'
                  : 'bg-white text-stone border border-hair hover:bg-ivory hover:text-peacock'
              }`}
            >
              <Icon size={13} />
              {label}
            </button>
          );
        })}
      </div>

      {activeGroup === 'hero' && (
        <>
          <HeroSlidesManager />
          <p className="text-xs text-stone pt-2">
            <b className="text-ink">Single hero &amp; slider settings</b> — the fields below are shown only when there are no slides,
            except the corner text and slide speed, which apply to the slideshow too.
          </p>
        </>
      )}

      {/* Settings Panel */}
      <div className="bg-white border border-hair rounded-xl overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-stone text-sm">Loading settings…</div>
        ) : (
          <>
            <div className="divide-y divide-hair">
              {groupSettings.map(s => (
                <div key={s.key} className="px-5 py-4">
                  <label className="block text-xs font-medium text-ink mb-1.5">
                    {s.label}
                    <span className="ml-2 text-stone font-normal font-mono">{s.key}</span>
                  </label>

                  {s.type === 'text' && (
                    <input
                      type="text"
                      value={val(s.key)}
                      onChange={e => setDraft(s.key, e.target.value)}
                      className="w-full border border-hair rounded-lg px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-gold/30 focus:border-gold focus:border-transparent bg-ivory"
                      placeholder={s.label}
                    />
                  )}

                  {s.type === 'textarea' && (
                    <textarea
                      rows={/one per line/i.test(s.label) ? 6 : 3}
                      value={val(s.key)}
                      onChange={e => setDraft(s.key, e.target.value)}
                      className="w-full border border-hair rounded-lg px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-gold/30 focus:border-gold focus:border-transparent bg-ivory resize-y"
                      placeholder={s.label}
                    />
                  )}

                  {s.type === 'image' && (
                    <ImageField
                      fieldKey={s.key}
                      currentValue={s.value}
                      draft={drafts[s.key]}
                      onFileChange={file => setDraft(s.key, file)}
                      onClear={() => setDraft(s.key, '')}
                    />
                  )}

                  {s.type === 'boolean' && (
                    <div className="flex items-center gap-3">
                      <BooleanToggle
                        value={val(s.key)}
                        onChange={v => setDraft(s.key, v)}
                      />
                      <span className="text-sm text-stone">
                        {val(s.key) === '1' ? 'Enabled' : 'Disabled'}
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Footer */}
            <div className="px-5 py-3 bg-ivory border-t border-hair flex items-center justify-between gap-3 flex-wrap">
              <p className="text-xs text-stone">
                {hasDrafts ? 'You have unsaved changes in this section.' : 'No unsaved changes.'}
              </p>
              <button
                onClick={() => saveMutation.mutate()}
                disabled={saveMutation.isPending}
                className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-ink text-white rounded-lg hover:bg-peacock-deep disabled:opacity-60 transition-colors"
              >
                {saveMutation.isPending ? 'Saving…' : (
                  <><Check size={14} /> Save Changes</>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
