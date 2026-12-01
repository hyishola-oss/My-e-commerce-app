import { Component, useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { PageSpinner } from './ui/Feedback';
import Button from './ui/Button';

// Sends the visitor back to the top of the page whenever the route changes.
export function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

// Pages that need a login (and optionally an admin role).
export function ProtectedRoute({ children, adminOnly = false }) {
  const status = useAuthStore((s) => s.status);
  const user = useAuthStore((s) => s.user);
  const location = useLocation();
  if (status === 'loading') return <PageSpinner />;
  if (status !== 'authenticated') return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (adminOnly && user.role !== 'admin') return <Navigate to="/" replace />;
  return children;
}

// Only for guests (login/register): logged-in users get sent to their account instead.
export function GuestRoute({ children }) {
  const status = useAuthStore((s) => s.status);
  if (status === 'loading') return <PageSpinner />;
  if (status === 'authenticated') return <Navigate to="/account" replace />;
  return children;
}

// If a page crashes while rendering, show this instead of a blank white screen.
export class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { console.error('UI crashed:', error); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
        <h1 className="text-2xl font-bold">Something went wrong</h1>
        <p className="mt-2 max-w-md text-slate-500">An unexpected error occurred. Reloading the page usually fixes it.</p>
        <Button className="mt-6" onClick={() => window.location.assign('/')}>Back to home</Button>
      </div>
    );
  }
}
