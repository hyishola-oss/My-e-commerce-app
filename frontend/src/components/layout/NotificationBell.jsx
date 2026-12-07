import { Bell, CheckCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useClickOutside } from '../../hooks/misc';
import { timeAgo } from '../../lib/format';
import { useAuthStore } from '../../store/authStore';
import { useNotificationStore } from '../../store/notificationStore';

const POLL_MS = 60_000;

// Where clicking a notification should take you.
export const notificationLink = (n) => (n.data?.orderId ? `/account/orders/${n.data.orderId}` : '/account/notifications');

export default function NotificationBell() {
  const status = useAuthStore((s) => s.status);
  const items = useNotificationStore((s) => s.items);
  const unread = useNotificationStore((s) => s.unreadCount);
  const { refresh, markRead, markAllRead } = useNotificationStore.getState();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useClickOutside(close);
  const navigate = useNavigate();

  // Check for new notifications now, then once a minute while the person is logged in.
  useEffect(() => {
    if (status !== 'authenticated') return undefined;
    refresh().catch(() => {});
    const timer = setInterval(() => refresh().catch(() => {}), POLL_MS);
    return () => clearInterval(timer);
  }, [status, refresh]);

  if (status !== 'authenticated') return null;

  const openItem = (n) => {
    close();
    if (!n.isRead) markRead(n.id).catch(() => {});
    navigate(notificationLink(n));
  };

  return (
    <div ref={ref} className="relative">
      <button onClick={() => { setOpen((o) => !o); if (!open) refresh().catch(() => {}); }} aria-expanded={open} aria-haspopup="true"
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'} className="relative rounded-full p-2 text-slate-700 hover:bg-slate-100">
        <Bell className="h-5 w-5" />
        {unread > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">{unread > 99 ? '99+' : unread}</span>}
      </button>
      {open && (
        <div className="fixed inset-x-3 top-[4.5rem] z-50 animate-fade-in overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <p className="font-semibold">Notifications</p>
            {unread > 0 && <button onClick={() => markAllRead().catch(() => {})} className="flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"><CheckCheck className="h-3.5 w-3.5" />Mark all as read</button>}
          </div>
          {items.length === 0 ? <p className="px-4 py-10 text-center text-sm text-slate-500">You're all caught up. Order updates will appear here.</p> : (
            <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
              {items.map((n) => (
                <li key={n.id}>
                  <button onClick={() => openItem(n)} className={`flex w-full gap-3 px-4 py-3 text-left hover:bg-slate-50 ${n.isRead ? '' : 'bg-brand-50/50'}`}>
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.isRead ? 'bg-transparent' : 'bg-brand-600'}`} aria-label={n.isRead ? undefined : 'Unread'} />
                    <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{n.title}</span>
                      <span className="line-clamp-2 text-sm text-slate-600">{n.message}</span>
                      <span className="mt-0.5 block text-xs text-slate-400">{timeAgo(n.createdAt)}</span></span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Link to="/account/notifications" onClick={close} className="block border-t border-slate-100 px-4 py-3 text-center text-sm font-semibold text-brand-700 hover:bg-slate-50">View all notifications</Link>
        </div>
      )}
    </div>
  );
}
