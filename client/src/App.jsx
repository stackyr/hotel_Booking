import { Component } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppProvider, useApp } from './context/AppContext';
import ToastBanner from './components/ToastBanner';
import SplashPreloader from './components/SplashPreloader';
import AuthTransitionOverlay from './components/AuthTransitionOverlay';
import SmoothScroll from './components/SmoothScroll';
import PublicLayout from './layouts/PublicLayout';
import AdminLayout from './layouts/AdminLayout';
import HomePage from './pages/public/HomePage';
import RoomsPage from './pages/public/RoomsPage';
import RoomDetailPage from './pages/public/RoomDetailPage';
import CheckoutPage from './pages/public/CheckoutPage';
import GuestPortalPage from './pages/public/GuestPortalPage';
import { AboutPage, GalleryPage, ContactPage, PolicyPage } from './pages/public/CmsPages';
import { LoginPage, RegisterPage, ForgotPasswordPage, ResetPasswordPage } from './pages/auth/AuthPages';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminBookingsPage from './pages/admin/AdminBookingsPage';
import AdminRoomsPricingPage from './pages/admin/AdminRoomsPricingPage';
import AdminRoomDetailPage from './pages/admin/AdminRoomDetailPage';
import AdminBillingConfigPage from './pages/admin/AdminBillingConfigPage';
import { AdminBrandingPage, AdminUsersReviewsPage } from './pages/admin/AdminBrandingUsersPage';
import AdminContactsPage from './pages/admin/AdminContactsPage';
import DevConsolePage from './pages/dev/DevConsolePage';

const queryClient = new QueryClient();

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
          <div className="glass-panel rounded-3xl p-8 max-w-md w-full text-center space-y-4">
            <h1 className="font-display text-2xl font-bold text-slate-900">Something went wrong</h1>
            <p className="text-xs text-slate-600">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 rounded-full text-xs font-semibold brand-btn cursor-pointer"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function AppRoutes() {
  const { isBootstrapping, bootError } = useApp();

  if (isBootstrapping) {
    return null;
  }

  if (bootError) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="glass-panel rounded-3xl p-8 max-w-md w-full text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-slate-900">Backend Connection Unavailable</h1>
          <p className="text-xs text-slate-600">{bootError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-6 py-2.5 rounded-full text-xs font-semibold brand-btn cursor-pointer"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <SmoothScroll />
      <Routes>
        {/* Public Storefront & Guest Portal */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/rooms" element={<RoomsPage />} />
          <Route path="/rooms/:slug" element={<RoomDetailPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/account/bookings" element={<GuestPortalPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/gallery" element={<GalleryPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/policies/:slug" element={<PolicyPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Route>

        {/* Hotel Owner / Client Admin Panel */}
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboardPage />} />
          <Route path="bookings" element={<AdminBookingsPage />} />
          <Route path="contacts" element={<AdminContactsPage />} />
          <Route path="rooms" element={<AdminRoomsPricingPage />} />
          <Route path="rooms/:roomId" element={<AdminRoomDetailPage />} />
          <Route path="billing" element={<AdminBillingConfigPage />} />
          <Route path="branding" element={<AdminBrandingPage />} />
          <Route path="users" element={<AdminUsersReviewsPage />} />
        </Route>

        {/* High-Security Developer Super-Admin Mode */}
        <Route path="/dev-console" element={<DevConsolePage />} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <ToastBanner />
    </>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AppProvider>
          <BrowserRouter>
            <SplashPreloader />
            <AuthTransitionOverlay />
            <AppRoutes />
          </BrowserRouter>
        </AppProvider>
      </QueryClientProvider>
    </AppErrorBoundary>
  );
}
