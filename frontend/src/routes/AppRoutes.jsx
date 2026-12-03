import { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AccountLayout } from '@/components/layout/AccountLayout';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { GuestOnly, RequireAuth, RequireRole } from '@/components/shared/Guards';
import { PageSpinner } from '@/components/ui';

// Every page is code-split; the storefront never downloads the admin console.
const HomePage = lazy(() => import('@/features/catalog/pages/HomePage'));
const ShopPage = lazy(() => import('@/features/catalog/pages/ShopPage'));
const ProductPage = lazy(() => import('@/features/catalog/pages/ProductPage'));
const GalleryPage = lazy(() => import('@/features/catalog/pages/GalleryPage'));
const LoginPage = lazy(() => import('@/features/auth/pages/LoginPage'));
const RegisterPage = lazy(() => import('@/features/auth/pages/RegisterPage'));
const AuthCallbackPage = lazy(() => import('@/features/auth/pages/AuthCallbackPage'));
const NotFoundPage = lazy(() => import('@/features/catalog/pages/NotFoundPage'));

const DesignerPage = lazy(() => import('@/features/designer/pages/DesignerPage'));
const RevisionPage = lazy(() => import('@/features/designer/pages/RevisionPage'));
const TemplateEditorPage = lazy(() => import('@/features/designer/pages/TemplateEditorPage'));

const CheckoutPage = lazy(() => import('@/features/checkout/pages/CheckoutPage'));
const DemoPaymentPage = lazy(() => import('@/features/checkout/pages/DemoPaymentPage'));
const CheckoutSuccessPage = lazy(() => import('@/features/checkout/pages/CheckoutSuccessPage'));

const DashboardPage = lazy(() => import('@/features/account/pages/DashboardPage'));
const OrdersPage = lazy(() => import('@/features/account/pages/OrdersPage'));
const OrderDetailPage = lazy(() => import('@/features/account/pages/OrderDetailPage'));
const DesignsPage = lazy(() => import('@/features/account/pages/DesignsPage'));
const ProfilePage = lazy(() => import('@/features/account/pages/ProfilePage'));

const AdminOverviewPage = lazy(() => import('@/features/admin/pages/AdminOverviewPage'));
const JobsPage = lazy(() => import('@/features/admin/pages/JobsPage'));
const JobDetailPage = lazy(() => import('@/features/admin/pages/JobDetailPage'));
const UsersPage = lazy(() => import('@/features/admin/pages/UsersPage'));
const ProductsPage = lazy(() => import('@/features/admin/pages/ProductsPage'));
const ProductEditorPage = lazy(() => import('@/features/admin/pages/ProductEditorPage'));
const GalleryAdminPage = lazy(() => import('@/features/admin/pages/GalleryAdminPage'));

export function AppRoutes() {
  return (
    <Suspense fallback={<PageSpinner />}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<HomePage />} />
          <Route path="shop" element={<ShopPage />} />
          <Route path="shop/:division" element={<ShopPage />} />
          <Route path="products/:slug" element={<ProductPage />} />
          <Route path="gallery" element={<GalleryPage />} />
          <Route path="login" element={<GuestOnly><LoginPage /></GuestOnly>} />
          <Route path="register" element={<GuestOnly><RegisterPage /></GuestOnly>} />
          <Route path="auth/callback" element={<AuthCallbackPage />} />
          <Route element={<RequireAuth />}>
            <Route path="checkout/:orderId" element={<CheckoutPage />} />
            <Route path="checkout/:orderId/pay" element={<DemoPaymentPage />} />
            <Route path="checkout/:orderId/success" element={<CheckoutSuccessPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        {/* Full-screen editor: visitors may design before signing up. */}
        <Route path="design/:slug" element={<DesignerPage />} />
        <Route path="account/orders/:orderId/revise" element={<RequireAuth><RevisionPage /></RequireAuth>} />
        <Route path="admin/products/:productId/templates/:templateId" element={<RequireRole role="admin"><TemplateEditorPage /></RequireRole>} />

        <Route path="account" element={<RequireAuth><AccountLayout /></RequireAuth>}>
          <Route index element={<DashboardPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="orders/:orderId" element={<OrderDetailPage />} />
          <Route path="designs" element={<DesignsPage />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>

        <Route path="admin" element={<RequireRole role="admin"><AdminLayout /></RequireRole>}>
          <Route index element={<AdminOverviewPage />} />
          <Route path="jobs" element={<JobsPage view="active" />} />
          <Route path="archive" element={<JobsPage view="archive" />} />
          <Route path="jobs/:orderId" element={<JobDetailPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="products/:productId" element={<ProductEditorPage />} />
          <Route path="gallery" element={<GalleryAdminPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
