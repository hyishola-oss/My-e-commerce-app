import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { notificationLink } from '../../components/layout/NotificationBell';
import Button from '../../components/ui/Button';
import { EmptyState, ErrorBox, PageSpinner } from '../../components/ui/Feedback';
import Pagination from '../../components/ui/Pagination';
import { useApi } from '../../hooks/useApi';
import { useDocumentTitle } from '../../hooks/misc';
import { formatDate, timeAgo } from '../../lib/format';
import { notificationService } from '../../services';
import { useNotificationStore } from '../../store/notificationStore';
import { toast } from '../../store/toastStore';

export default function Notifications() {
  useDocumentTitle('Notifications');
  const [page, setPage] = useState(1);
  const navigate = useNavigate();
  const { data, loading, error, reload } = useApi(() => notificationService.list({ page, limit: 10 }), [page]);
  const store = useNotificationStore.getState();

  const run = async (job, failMessage) => {
    try { await job(); await reload(); } catch (err) { toast.error(err.message || failMessage); }
  };
  const open = async (n) => {
    if (!n.isRead) await store.markRead(n.id).catch(() => {});
    navigate(notificationLink(n));
  };

  if (loading && !data) return <PageSpinner />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Notifications {data.unreadCount > 0 && <span className="ml-1 rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">{data.unreadCount} new</span>}</h2>
        {data.unreadCount > 0 && <Button size="sm" variant="secondary" onClick={() => run(() => store.markAllRead(), 'Could not update')}><CheckCheck className="h-4 w-4" />Mark all as read</Button>}
      </div>

      {data.items.length === 0 ? (
        <div className="card"><EmptyState icon={Bell} title="No notifications yet" text="Updates about your orders and payments will appear here." /></div>
      ) : (
        <>
          <ul className="card divide-y divide-slate-100 overflow-hidden">
            {data.items.map((n) => (
              <li key={n.id} className={`flex items-start gap-3 px-4 py-4 sm:px-5 ${n.isRead ? '' : 'bg-brand-50/50'}`}>
                <span className={`mt-2 h-2 w-2 shrink-0 rounded-full ${n.isRead ? 'bg-transparent' : 'bg-brand-600'}`} />
                <button onClick={() => open(n)} className="min-w-0 flex-1 text-left">
                  <span className="block font-semibold">{n.title}</span>
                  <span className="block text-sm text-slate-600">{n.message}</span>
                  <span className="mt-1 block text-xs text-slate-400" title={formatDate(n.createdAt, true)}>{timeAgo(n.createdAt)}</span>
                </button>
                <button onClick={() => run(() => store.remove(n.id), 'Could not delete')} aria-label={`Delete notification: ${n.title}`} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
          <Pagination page={data.pagination.page} totalPages={data.pagination.totalPages} onChange={setPage} />
        </>
      )}
    </div>
  );
}
