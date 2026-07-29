import { useState, useEffect, useCallback, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useLang } from '@/i18n/LanguageContext';
import { useToast } from '@/contexts/ToastContext';
import { reviewApi, type ApiReview, type MyReviewStatus } from '@/api/review';
import { ApiError } from '@/api/client';
import { formatDate } from '@/utils/format';

interface ProductReviewsProps {
  slug: string;
}

const STARS = [1, 2, 3, 4, 5];

export const ProductReviews = ({ slug }: ProductReviewsProps) => {
  const { user } = useAuth();
  const { t } = useLang();
  const toast = useToast();
  const r = t.review;

  const [reviews, setReviews] = useState<ApiReview[]>([]);
  const [reviewsLoaded, setReviewsLoaded] = useState(false);
  const [myStatus, setMyStatus] = useState<MyReviewStatus | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadReviews = useCallback(() => {
    reviewApi.list(slug, 1, 50)
      .then((res) => setReviews(res.items))
      .catch(() => {})
      .finally(() => setReviewsLoaded(true));
  }, [slug]);

  useEffect(() => {
    setReviews([]); setReviewsLoaded(false); setMyStatus(null); setRating(0); setComment('');
    loadReviews();
  }, [slug, loadReviews]);

  useEffect(() => {
    if (!user) { setMyStatus(null); return; }
    reviewApi.myStatus(slug)
      .then((status) => {
        setMyStatus(status);
        if (status.review) {
          setRating(status.review.rating);
          setComment(status.review.comment ?? '');
        }
      })
      .catch(() => {});
  }, [slug, user]);

  const isEdit = !!myStatus?.review;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (rating < 1) return;
    setSubmitting(true);
    try {
      const body = { rating, comment: comment.trim() || undefined };
      const saved = isEdit ? await reviewApi.update(slug, body) : await reviewApi.create(slug, body);
      setMyStatus((prev) => (prev ? { ...prev, review: saved } : { hasPurchased: true, review: saved }));
      loadReviews();
      toast.success(isEdit ? r.update : r.submit);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Đã xảy ra lỗi. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(r.deleteConfirm)) return;
    try {
      await reviewApi.delete(slug);
      setMyStatus((prev) => (prev ? { ...prev, review: null } : prev));
      setRating(0);
      setComment('');
      loadReviews();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Đã xảy ra lỗi. Vui lòng thử lại.');
    }
  };

  return (
    <div className="review-section">
      <h3>{r.title}</h3>

      {reviewsLoaded && (
        reviews.length === 0 ? (
          <p style={{ color: 'var(--color-text-muted)' }}>{r.empty}</p>
        ) : (
          <div className="review-list">
            {reviews.map((rv) => (
              <div key={rv.id} className="review-item">
                <div className="review-item-header">
                  <span className="review-item-author">{rv.userName}</span>
                  <span className="review-item-date">{formatDate(rv.createdAt)}</span>
                </div>
                <div className="review-item-stars">
                  {'★'.repeat(rv.rating)}{'☆'.repeat(5 - rv.rating)}
                </div>
                {rv.comment && <p>{rv.comment}</p>}
              </div>
            ))}
          </div>
        )
      )}

      {!user && (
        <p className="review-form" style={{ color: 'var(--color-text-muted)' }}>
          <Link to="/auth">{r.loginRequired}</Link>
        </p>
      )}

      {user && myStatus && !myStatus.hasPurchased && (
        <p className="review-form" style={{ color: 'var(--color-text-muted)' }}>{r.purchaseRequired}</p>
      )}

      {user && myStatus?.hasPurchased && (
        <form onSubmit={handleSubmit} className="review-form">
          <h4>{isEdit ? r.editTitle : r.writeTitle}</h4>
          <div className="form-field">
            <label>{r.yourRating}</label>
            <div className="star-picker">
              {STARS.map((s) => (
                <button
                  type="button"
                  key={s}
                  className={s <= rating ? 'filled' : ''}
                  onClick={() => setRating(s)}
                  aria-label={`${s} sao`}
                >
                  {s <= rating ? '★' : '☆'}
                </button>
              ))}
            </div>
          </div>
          <div className="form-field">
            <textarea
              rows={3}
              placeholder={r.commentPlaceholder}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </div>
          <div className="review-actions">
            <button type="submit" className="btn btn-primary" disabled={submitting || rating < 1}>
              {submitting ? r.submitting : isEdit ? r.update : r.submit}
            </button>
            {isEdit && (
              <button type="button" className="link-btn" onClick={handleDelete}>{r.delete}</button>
            )}
          </div>
        </form>
      )}
    </div>
  );
};
