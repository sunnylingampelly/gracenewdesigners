import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { useSite } from '../../lib/site';
import { Eye, EyeOff, Loader2 } from 'lucide-react';

export default function LoginPage() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuthStore();
  const navigate = useNavigate();
  const { brand, logo, img, s } = useSite();
  const hero = img('hero_image');

  async function handleSubmit(e) {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      await login(form.email, form.password);
      navigate('/admin');
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="admin min-h-screen grid lg:grid-cols-[1.1fr_1fr]">
      {/* Editorial image panel */}
      <div className="relative hidden lg:block bg-night overflow-hidden">
        {hero && <img src={hero} alt="" className="absolute inset-0 h-full w-full object-cover opacity-70 animate-ken-burns" />}
        <div className="absolute inset-0 bg-gradient-to-t from-night via-night/40 to-night/10" />
        <div className="absolute -top-32 -left-32 h-96 w-96 rounded-full bg-peacock/25 blur-3xl" />
        <div className="relative h-full flex flex-col justify-end p-14 text-ivory animate-fade-up">
          <span className="gold-rule mb-6" />
          <p className="eyebrow text-gold-soft mb-4">{s('brand_tagline')}</p>
          <h2 className="display text-6xl leading-[0.95]">
            The <em className="text-gold-soft">atelier</em>,<br />behind the seams.
          </h2>
        </div>
      </div>

      {/* Form panel */}
      <div className="flex items-center justify-center px-6 py-16 bg-ivory">
        <div className="w-full max-w-sm animate-fade-up">
          <div className="text-center mb-10">
            <img src={logo} alt="" className="mx-auto h-16 w-16 rounded-full object-cover ring-1 ring-gold/40 mb-5" onError={e => { e.currentTarget.style.display = 'none'; }} />
            <h1 className="display text-4xl text-ink">{brand}</h1>
            <div className="flex items-center justify-center gap-3 mt-3">
              <span className="h-px w-8 bg-gold" />
              <p className="eyebrow text-stone">Staff Portal</p>
              <span className="h-px w-8 bg-gold" />
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-md">{error}</div>
            )}
            <div>
              <label className="label">Email</label>
              <input type="email" required autoFocus autoComplete="username" className="input h-12"
                value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} />
            </div>
            <div>
              <label className="label">Password</label>
              <div className="relative">
                <input type={showPw ? 'text' : 'password'} required autoComplete="current-password" className="input h-12 pr-11"
                  value={form.password} onChange={e => setForm(p => ({ ...p, password: e.target.value }))} />
                <button type="button" onClick={() => setShowPw(v => !v)} tabIndex={-1}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone hover:text-ink">
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full h-12 mt-2">
              {loading ? <><Loader2 size={15} className="animate-spin" /> Signing in…</> : 'Sign in'}
            </button>
          </form>

          <p className="text-center mt-10">
            <a href="/" className="link-lux text-stone hover:text-ink">← Back to website</a>
          </p>
        </div>
      </div>
    </div>
  );
}
