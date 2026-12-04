import { BadgeCheck, Star } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useApi } from '../../hooks/useApi';
import { formatDate } from '../../lib/format';
import { reviewService } from '../../services';
import { useAuthStore } from '../../store/authStore';
import { toast } from '../../store/toastStore';
import Button from '../ui/Button';
import { Alert, ErrorBox } from '../ui/Feedback';
import Pagination from '../ui/Pagination';
import { RatingStars } from './parts';

function StarPicker({ value, onChange }) {
  return (
    <div role="group" aria-label="Your rating" className="flex gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" onClick={() => onChange(n)} aria-label={`Rate ${n} star${n > 1 ? 's' : ''}`} aria-pressed={value === n} className="rounded p-0.5">
          <Star className={`h-8 w-8 transition ${n <= value ? 'fill-amber-400 text-amber-400' : 'text-slate-300 hover:text-amber-300'}`} />
        </button>
      ))}
    </div>
  );
}

function ReviewForm({ productRef, existing, onSaved, onDeleted }) {
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [title, setTitle] = useState(existing?.title ?? '');
  const [comment, setComment] = useState(existing?.comment ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    if (!rating) return setError('Please choose a star rating');
    setBusy(true); setError(null);
    try {
      await reviewService.save(productRef, { rating, title: title.trim() || null, comment: comment.trim() || null });
      toast.success(existing ? 'Your review was updated' : 'Thank you for your review!');
      onSaved();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const remove = async () => {
    setBusy(true);
    try { await reviewService.remove(productRef); toast.success('Your review was deleted'); setRating(0); setTitle(''); setComment(''); onDeleted(); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const field = 'w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20';

  return (
    <form onSubmit={submit} className="card mt-6 space-y-4 p-5 sm:p-6">
      <h3 className="font-semibold">{existing ? 'Edit your review' : 'Write a review'}</h3>
      {error && <Alert type="error">{error}</Alert>}
      <StarPicker value={rating} onChange={setRating} />
      <div><label htmlFor="rv-title" className="mb-1.5 block text-sm font-medium">Title (optional)</label>
        <input id="rv-title" className={field} maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Sum it up in a few words" /></div>
      <div><label htmlFor="rv-comment" className="mb-1.5 block text-sm font-medium">Your review (optional)</label>
        <textarea id="rv-comment" rows={4} maxLength={2000} className={field} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="What did you like or dislike?" /></div>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={busy}>{existing ? 'Update review' : 'Submit review'}</Button>
        {existing && <Button type="button" variant="ghost" disabled={busy} onClick={remove}>Delete my review</Button>}
      </div>
    </form>
  );
}

export default function ReviewsSection({ product, onChanged }) {
  const [page, setPage] = useState(1);
  const status = useAuthStore((s) => s.status);
  const location = useLocation();
  const { data, loading, error, reload } = useApi(() => reviewService.list(product.slug, { page, limit: 6 }), [product.slug, page, status]);
  const { summary, items = [], pagination, viewer } = data ?? {};
  const changed = () => { reload(); onChanged?.(); };

  return (
    <section id="reviews" className="mt-16 scroll-mt-32">
      <h2 className="text-xl font-bold sm:text-2xl">Customer reviews</h2>
      {error ? <div className="mt-4"><ErrorBox error={error} onRetry={reload} /></div> : (
        <>
          <div className="mt-5 grid gap-8 md:grid-cols-[220px_1fr]">
            <div>
              {summary?.count > 0 ? (
                <>
                  <p className="text-5xl font-extrabold">{summary.average.toFixed(1)}</p>
                  <RatingStars rating={summary.average} size="h-5 w-5" />
                  <p className="mt-1 text-sm text-slate-500">{summary.count} review{summary.count === 1 ? '' : 's'}</p>
                  <div className="mt-4 space-y-1.5">
                    {[5, 4, 3, 2, 1].map((n) => (
                      <div key={n} className="flex items-center gap-2 text-xs">
                        <span className="w-3">{n}</span><Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-amber-400" style={{ width: `${(summary.distribution[n] / summary.count) * 100}%` }} />
                        </div>
                        <span className="w-5 text-right text-slate-500">{summary.distribution[n]}</span>
                      </div>
                    ))}
                  </div>
                </>
              ) : <p className="text-sm text-slate-500">{loading ? 'Loading reviews…' : 'No reviews yet. Be the first to share your thoughts.'}</p>}
            </div>

            <div>
              {items.length > 0 && (
                <ul className="divide-y divide-slate-100">
                  {items.map((r) => (
                    <li key={r.id} className="py-5 first:pt-0">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <RatingStars rating={r.rating} />
                        <span className="text-sm font-semibold">{r.author}{r.mine && <span className="ml-1.5 text-xs font-normal text-brand-700">(you)</span>}</span>
                        <span className="inline-flex items-center gap-1 text-xs text-brand-700"><BadgeCheck className="h-3.5 w-3.5" />Verified purchase</span>
                        <span className="text-xs text-slate-400">{formatDate(r.createdAt)}</span>
                      </div>
                      {r.title && <p className="mt-2 font-semibold">{r.title}</p>}
                      {r.comment && <p className="mt-1 whitespace-pre-line text-sm leading-6 text-slate-600">{r.comment}</p>}
                    </li>
                  ))}
                </ul>
              )}
              <Pagination page={pagination?.page ?? 1} totalPages={pagination?.totalPages ?? 1} onChange={setPage} />

              {status !== 'authenticated' ? (
                <p className="mt-6 text-sm text-slate-500"><Link className="link" to="/login" state={{ from: location.pathname }}>Log in</Link> to review products you have bought.</p>
              ) : viewer?.canReview ? (
                <ReviewForm key={viewer.myReview?.id ?? 'new'} productRef={product.slug} existing={viewer.myReview} onSaved={changed} onDeleted={changed} />
              ) : viewer ? (
                <div className="mt-6"><Alert type="info">Only customers who have bought this product can review it.</Alert></div>
              ) : null}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
