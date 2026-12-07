import { Suspense, lazy, useEffect } from 'react';
import { Route, Routes } from 'react-router-dom';
import { PageSpinner, Toaster } from './components/ui/Feedback';
import { ErrorBoundary, GuestRoute, ProtectedRoute, ScrollToTop } from './components/RouteHelpers';
import MainLayout from './layouts/MainLayout';
import { useAuthStore } from './store/authStore';

// Each page is loaded only when first visited, keeping the first load small and fast.
const Home = lazy(() => import('./pages/Home'));
const Shop = lazy(() => import('./pages/Shop'));
const ProductDetails = lazy(() => import('./pages/ProductDetails'));
const Categories = lazy(() => import('./pages/Categories'));
const Cart = lazy(() => import('./pages/Cart'));
const Wishlist = lazy(() => import('./pages/Wishlist'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const NotFound = lazy(() => import('./pages/NotFound'));
const Forgot = lazy(() => import('./pages/PasswordReset').then((m) => ({ default: m.ForgotPassword })));
const Reset = lazy(() => import('./pages/PasswordReset').then((m) => ({ default: m.ResetPassword })));
const Checkout = lazy(() => import('./pages/Checkout'));
const CheckoutVerify = lazy(() => import('./pages/CheckoutVerify'));
const AccountLayout = lazy(() => import('./pages/account/AccountLayout'));
const Overview = lazy(() => import('./pages/account/Overview'));
const Orders = lazy(() => import('./pages/account/Orders'));
const OrderDetail = lazy(() => import('./pages/account/OrderDetail'));
const OrderTrack = lazy(() => import('./pages/account/OrderDetail').then((m) => ({ default: m.OrderTrack })));
const Notifications = lazy(() => import('./pages/account/Notifications'));
const Unsubscribe = lazy(() => import('./pages/Unsubscribe'));
const Addresses = lazy(() => import('./pages/account/Addresses'));
const Profile = lazy(() => import('./pages/account/Profile'));
const About = lazy(() => import('./pages/Static').then((m) => ({ default: m.About })));
const Contact = lazy(() => import('./pages/Static').then((m) => ({ default: m.Contact })));
const Policy = lazy(() => import('./pages/Static').then((m) => ({ default: m.Policy })));

export default function App() {
  const init = useAuthStore((s) => s.init);
  useEffect(() => { init(); }, [init]);

  return (
    <ErrorBoundary>
      <ScrollToTop />
      <Suspense fallback={<PageSpinner />}>
        <Routes>
          <Route element={<MainLayout />}>
            <Route index element={<Home />} />
            <Route path="shop" element={<Shop />} />
            <Route path="categories" element={<Categories />} />
            <Route path="product/:slug" element={<ProductDetails />} />
            <Route path="cart" element={<Cart />} />
            <Route path="wishlist" element={<ProtectedRoute><Wishlist /></ProtectedRoute>} />
            <Route path="checkout" element={<ProtectedRoute><Checkout /></ProtectedRoute>} />
            <Route path="checkout/verify" element={<ProtectedRoute><CheckoutVerify /></ProtectedRoute>} />
            <Route path="account" element={<ProtectedRoute><AccountLayout /></ProtectedRoute>}>
              <Route index element={<Overview />} />
              <Route path="orders" element={<Orders />} />
              <Route path="orders/track/:reference" element={<OrderTrack />} />
              <Route path="orders/:id" element={<OrderDetail />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="addresses" element={<Addresses />} />
              <Route path="profile" element={<Profile />} />
            </Route>
            <Route path="login" element={<GuestRoute><Login /></GuestRoute>} />
            <Route path="register" element={<GuestRoute><Register /></GuestRoute>} />
            <Route path="forgot-password" element={<Forgot />} />
            <Route path="reset-password" element={<Reset />} />
            <Route path="unsubscribe" element={<Unsubscribe />} />
            <Route path="about" element={<About />} />
            <Route path="contact" element={<Contact />} />
            <Route path="policies/:slug" element={<Policy />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Suspense>
      <Toaster />
    </ErrorBoundary>
  );
}
