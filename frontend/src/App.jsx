import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useParams } from 'react-router-dom';
import { useAuthStore } from './store/authStore';

// Public pages
import PublicLayout  from './components/layout/PublicLayout';
import Home          from './pages/public/Home';
import Collections  from './pages/public/Collections';
import ProductDetail from './pages/public/ProductDetail';
import NotFound      from './pages/public/NotFound';

// Old links used /product/:id (singular) — keep them working.
function LegacyProductRedirect() {
  const { id } = useParams();
  return <Navigate to={`/products/${id}`} replace />;
}

// Admin pages — loaded on demand so shoppers never download the admin bundle
const AdminLayout = lazy(() => import('./components/layout/AdminLayout'));
const LoginPage = lazy(() => import('./pages/admin/Login'));
const Dashboard = lazy(() => import('./pages/admin/Dashboard'));
const Products = lazy(() => import('./pages/admin/Products'));
const Purchases = lazy(() => import('./pages/admin/Purchases'));
const Sales = lazy(() => import('./pages/admin/Sales'));
const NewSale = lazy(() => import('./pages/admin/NewSale'));
const CRM = lazy(() => import('./pages/admin/CRM'));
const Reports = lazy(() => import('./pages/admin/Reports'));
const AuditLog = lazy(() => import('./pages/admin/AuditLog'));
const Users = lazy(() => import('./pages/admin/Users'));
const Categories = lazy(() => import('./pages/admin/Categories'));
const SiteContent = lazy(() => import('./pages/admin/SiteContent'));
const Security = lazy(() => import('./pages/admin/Security'));
const SaleDetail = lazy(() => import('./pages/admin/SaleDetail'));

const AdminFallback = () => <div className="min-h-screen flex items-center justify-center text-gray-500">Loading…</div>;

function RequireAuth({ children }) {
  const { user, loading } = useAuthStore();
  if (loading) return <div className="min-h-screen flex items-center justify-center text-gray-500">Loading…</div>;
  if (!user)   return <Navigate to="/admin/login" replace />;
  return children;
}

function RequirePermission({ module, children }) {
  const { hasPermission } = useAuthStore();
  if (!hasPermission(module)) return <Navigate to="/admin" replace />;
  return children;
}

export default function App() {
  const init = useAuthStore(s => s.init);
  useEffect(() => { init(); }, [init]);

  return (
    <BrowserRouter>
      <Suspense fallback={<AdminFallback />}>
      <Routes>
        {/* ── PUBLIC ── */}
        <Route element={<PublicLayout />}>
          <Route index              element={<Home />} />
          <Route path="collections" element={<Collections />} />
          <Route path="products/:slug" element={<ProductDetail />} />
          <Route path="product/:id"    element={<LegacyProductRedirect />} />
          <Route path="*"              element={<NotFound />} />
        </Route>

        {/* ── ADMIN ── */}
        <Route path="admin/login" element={<LoginPage />} />
        <Route path="admin" element={<RequireAuth><AdminLayout /></RequireAuth>}>
          <Route index             element={<Dashboard />} />
          <Route path="products"   element={<RequirePermission module="products"><Products /></RequirePermission>} />
          <Route path="purchases"  element={<RequirePermission module="purchases"><Purchases /></RequirePermission>} />
          <Route path="sales"      element={<RequirePermission module="sales"><Sales /></RequirePermission>} />
          <Route path="sales/new"  element={<RequirePermission module="sales"><NewSale /></RequirePermission>} />
          <Route path="sales/:id"  element={<RequirePermission module="sales"><SaleDetail /></RequirePermission>} />
          <Route path="crm"        element={<RequirePermission module="crm"><CRM /></RequirePermission>} />
          <Route path="reports"    element={<RequirePermission module="reports"><Reports /></RequirePermission>} />
          <Route path="audit"      element={<RequirePermission module="audit"><AuditLog /></RequirePermission>} />
          <Route path="users"       element={<RequirePermission module="users"><Users /></RequirePermission>} />
          <Route path="categories"   element={<RequirePermission module="categories"><Categories /></RequirePermission>} />
          <Route path="site-content" element={<RequirePermission module="site_content"><SiteContent /></RequirePermission>} />
          <Route path="security"     element={<Security />} />
        </Route>
      </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
