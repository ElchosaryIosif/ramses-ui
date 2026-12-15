import { useCallback, useEffect, useState } from 'react';
import { api, type AdminReview, type ReviewStatus } from '../../services/api';
import { useAuth } from '../../store/useAuth';
import { Stars } from '../common/Stars';

type Filter = ReviewStatus | 'ALL';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'PENDING', label: '⏳ Σε αναμονή' },
  { value: 'PUBLISHED', label: '✅ Δημοσιευμένες' },
  { value: 'REJECTED', label: '✖ Απορριφθείσες' },
  { value: 'ALL', label: 'Όλες' },
];

const when = (iso: string) =>
  new Date(iso).toLocaleString('el-GR', { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * Reviews from customers' emailed links. Each waits here until it is published. The law and
 * Google allow rejecting spam, insults and personal data, but not a review for being negative.
 */
export const ReviewsPanel = () => {
  const token = useAuth((s) => s.token);
  const expire = useAuth((s) => s.expire);
  const [reviews, setReviews] = useState<AdminReview[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<Filter>('PENDING');

  const load = useCallback(async () => {
    if (!token) return;
    setFailed(false);
    const res = await api.reviews(token);
    if (res.ok) setReviews(res.data);
    else if (res.status === 401) expire();
    else setFailed(true);
  }, [token, expire]);

  useEffect(() => {
    void load();
  }, [load]);

  const change = async (id: string, update: { status?: ReviewStatus; reply?: string }) => {
    if (!token) return false;
    const res = await api.moderateReview(token, id, update);
    if (res.ok) {
      setReviews((list) => list?.map((r) => (r.id === id ? res.data : r)) ?? null);
      return true;
    }
    if (res.status === 401) expire();
    else alert('Η αλλαγή δεν αποθηκεύτηκε. Δοκίμασε ξανά.');
    return false;
  };

  if (failed) {
    return (
      <div className="admin-empty small">
        <span>Δεν φορτώθηκαν οι κριτικές.</span>
        <button type="button" className="btn-secondary" onClick={() => void load()}>
          Δοκίμασε ξανά
        </button>
      </div>
    );
  }
  if (!reviews) return <div className="admin-empty small">Φόρτωση…</div>;

  const shown = filter === 'ALL' ? reviews : reviews.filter((r) => r.status === filter);
  const pending = reviews.filter((r) => r.status === 'PENDING').length;

  return (
    <div className="order-list">
      <div className="admin-banner info">
        Κριτικές γράφουν μόνο πελάτες με παραγγελία «📦 Στάλθηκε»: 7 μέρες μετά τους στέλνουμε email με προσωπικό
        σύνδεσμο. Απόρριψε μόνο spam, προσβολές ή προσωπικά στοιχεία, όχι μια κριτική επειδή είναι αρνητική: δεν
        επιτρέπεται από τον νόμο ούτε από την Google. Σε μια αρνητική κριτική, μια ευγενική απάντηση βοηθάει.
      </div>
      <div className="order-list-head">
        <div className="review-filters" role="group" aria-label="Φίλτρο">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              className={`btn-secondary${filter === f.value ? ' active' : ''}`}
              aria-pressed={filter === f.value}
              onClick={() => setFilter(f.value)}
            >
              {f.label}
              {f.value === 'PENDING' && pending > 0 ? ` (${pending})` : ''}
            </button>
          ))}
        </div>
        <button type="button" className="btn-secondary" onClick={() => void load()}>
          ↻ Ανανέωση
        </button>
      </div>
      {shown.length === 0 ? (
        <div className="admin-empty">
          <span className="admin-empty-icon" aria-hidden>
            ⭐
          </span>
          <span>{filter === 'PENDING' ? 'Καμία κριτική σε αναμονή.' : 'Καμία κριτική εδώ.'}</span>
        </div>
      ) : (
        shown.map((r) => <ReviewCard key={r.id} review={r} onChange={change} />)
      )}
    </div>
  );
};

const ReviewCard = ({
  review: r,
  onChange,
}: {
  review: AdminReview;
  onChange: (id: string, update: { status?: ReviewStatus; reply?: string }) => Promise<boolean>;
}) => {
  const [reply, setReply] = useState(r.reply);
  const [busy, setBusy] = useState(false);

  const run = async (update: { status?: ReviewStatus; reply?: string }) => {
    setBusy(true);
    await onChange(r.id, update);
    setBusy(false);
  };

  return (
    <article className={`order-card review-admin status-${r.status.toLowerCase()}`}>
      <header className="order-card-head">
        <div>
          <strong>{r.productName}</strong>
          <small>
            {when(r.createdAt)} · {r.author} (παραγγελία: {r.customerName})
          </small>
        </div>
        <Stars value={r.rating} label={`${r.rating} από 5 αστέρια`} className="review-admin-stars" />
      </header>
      {r.body ? (
        <p className="review-admin-body">{r.body}</p>
      ) : (
        <p className="review-admin-body muted">Χωρίς κείμενο</p>
      )}
      <div className="form-group">
        <label className="form-label" htmlFor={`reply-${r.id}`}>
          Δημόσια απάντηση (προαιρετικά)
        </label>
        <textarea
          id={`reply-${r.id}`}
          className="form-textarea"
          rows={2}
          maxLength={2000}
          value={reply}
          onChange={(e) => setReply(e.target.value)}
        />
      </div>
      <div className="review-admin-actions">
        {reply !== r.reply && (
          <button type="button" className="btn-secondary" disabled={busy} onClick={() => void run({ reply })}>
            💬 Αποθήκευση απάντησης
          </button>
        )}
        {r.status !== 'PUBLISHED' && (
          <button
            type="button"
            className="btn-order"
            disabled={busy}
            onClick={() => void run(reply !== r.reply ? { status: 'PUBLISHED', reply } : { status: 'PUBLISHED' })}
          >
            ✅ Δημοσίευση
          </button>
        )}
        {r.status !== 'REJECTED' && (
          <button
            type="button"
            className="btn-secondary danger"
            disabled={busy}
            onClick={() =>
              confirm('Απόρριψη μόνο για spam, προσβολές ή προσωπικά στοιχεία. Να απορριφθεί;') &&
              void run({ status: 'REJECTED' })
            }
          >
            ✖ Απόρριψη
          </button>
        )}
      </div>
    </article>
  );
};
