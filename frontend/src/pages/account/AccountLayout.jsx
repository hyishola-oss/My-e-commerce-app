import { Bell, Heart, LayoutDashboard, LogOut, MapPin, Package, UserCog } from 'lucide-react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { useNotificationStore } from '../../store/notificationStore';
import { toast } from '../../store/toastStore';

const link = ({ isActive }) =>
  `flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${isActive ? 'bg-brand-50 text-brand-800' : 'text-slate-600 hover:bg-slate-50 hover:text-ink'}`;

export default function AccountLayout() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();
  const unread = useNotificationStore((s) => s.unreadCount);

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="mb-6"><h1 className="text-2xl font-bold sm:text-3xl">My account</h1>
        <p className="text-sm text-slate-500">{user?.fullName} · {user?.email}</p></div>
      <div className="grid items-start gap-6 lg:grid-cols-[240px_1fr]">
        <nav aria-label="Account" className="flex gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 lg:flex-col lg:overflow-visible">
          <NavLink to="/account" end className={link}><LayoutDashboard className="h-4 w-4" />Overview</NavLink>
          <NavLink to="/account/orders" className={link}><Package className="h-4 w-4" />Orders</NavLink>
          <NavLink to="/account/addresses" className={link}><MapPin className="h-4 w-4" />Addresses</NavLink>
          <NavLink to="/account/notifications" className={link}><Bell className="h-4 w-4" />Notifications{unread > 0 && <span className="ml-auto rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">{unread}</span>}</NavLink>
          <NavLink to="/account/profile" className={link}><UserCog className="h-4 w-4" />Profile &amp; security</NavLink>
          <NavLink to="/wishlist" className={link}><Heart className="h-4 w-4" />Wishlist</NavLink>
          <button onClick={async () => { await logout(); toast.info('You have been logged out'); navigate('/'); }}
            className="flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50">
            <LogOut className="h-4 w-4" />Log out
          </button>
        </nav>
        <div className="min-w-0"><Outlet /></div>
      </div>
    </div>
  );
}
