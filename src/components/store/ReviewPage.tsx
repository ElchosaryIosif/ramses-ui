import { useEffect, useState } from 'react';
import { api, mediaUrl, type ReviewInvite } from '../../services/api';
import { useLang } from '../../store/useLang';
import { useSettings } from '../../store/useSettings';
import { t, tf } from '../../i18n/translations';
import { linkClick } from '../../services/router';
import { StarInput } from '../common/Stars';
import type { Lang } from '../../types';

type Item = ReviewInvite['items'][number];

/**
 * /review/<token>: the page a customer's review email links to. The token proves they bought
 * these products; the API checks it again on every request. Search engines are kept out
 * (robots.txt, and a noindex tag from nginx and from here).
 */
export const ReviewPage = ({ token }: { token: string }) => {
  const lang = useLang((s) => s.lang);
  const settings = useSettings((s) => s.settings);
  const [invite, setInvite] = useState<ReviewInvite | null>(null);
  const [error, setError] = useState<'invalid' | 'expired' | 'network' | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());

  useEffect(() => {
    document.title = `${t('review_page_title', lang)} | Ramses Bazaar`;
  }, [lang]);

  useEffect(() => {
    const robots = document.createElement('meta');
    robots.name = 'robots';
    robots.content = 'noindex, nofollow';
    document.head.appendChild(robots);
    return () => robots.remove();
  }, []);

  const load = async () => {
    setError(null);
    const res = await api.reviewInvite(token);
    if (res.ok) setInvite(res.data);
    else setError(res.status === 410 ? 'expired' : res.status === 404 ? 'invalid' : 'network');
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const email = settings.email || 'ramsesbazaargr@hotmail.com';

  if (error === 'invalid' || error === 'expired') {
    return (
      <section className="product-page review-page">
        <div className="empty-store">
          <div className="empty-icon">✉️</div>
          <h1 className="product-missing-title">
            {t(error === 'expired' ? 'review_link_expired' : 'review_link_invalid', lang)}
          </h1>
          <p>
            {t('review_link_help', lang)} <a href={`mailto:${email}`}>{email}</a>
          </p>
          <a className="product-back" href="/" onClick={linkClick('/')}>
            ← {t('back_to_shop', lang)}
          </a>
        </div>
      </section>
    );
  }
  if (error === 'network') {
    return (
      <section className="product-page review-page">
        <div className="empty-store">
          <p>{t('review_err_failed', lang)}</p>
          <button type="button" className="btn-secondary" onClick={() => void load()}>
            {t('retry', lang)}
          </button>
        </div>
      </section>
    );
  }
  if (!invite) return <section className="product-page product-page-loading" aria-busy="true" />;

  const reviewed = (i: Item) => i.reviewed || done.has(i.productId);
  const allDone = invite.items.every(reviewed);

  return (
    <section className="product-page review-page">
      <h1 className="product-detail-name">{t('review_page_title', lang)}</h1>
      <p className="review-page-hello">{tf('review_hello', lang, { name: invite.firstName })}</p>
      <p className="review-page-intro">{t('review_intro', lang)}</p>
      <div className="review-form-list">
        {invite.items.map((item) => (
          <ReviewForm
            key={item.productId}
            token={token}
            item={item}
            lang={lang}
            author={invite.suggestedAuthor}
            sent={reviewed(item)}
            onSent={() => setDone((d) => new Set(d).add(item.productId))}
          />
        ))}
      </div>
      {allDone && <p className="review-page-thanks">{t('review_all_done', lang)}</p>}
      <a className="product-back" href="/" onClick={linkClick('/')}>
        ← {t('back_to_shop', lang)}
      </a>
    </section>
  );
};

const ReviewForm = ({
  token,
  item,
  lang,
  author: suggested,
  sent,
  onSent,
}: {
  token: string;
  item: Item;
  lang: Lang;
  author: string;
  sent: boolean;
  onSent: () => void;
}) => {
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState('');
  const [author, setAuthor] = useState(suggested);
  const [website, setWebsite] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const head = (
    <div className="review-form-product">
      {item.image ? (
        <img src={mediaUrl(item.image)} alt="" width={64} height={64} loading="lazy" decoding="async" />
      ) : (
        <div className="review-form-thumb" aria-hidden="true">
          🏺
        </div>
      )}
      <h2>{item.name}</h2>
    </div>
  );

  if (sent) {
    return (
      <article className="review-form done">
        {head}
        <p className="review-form-done">{t('review_done', lang)}</p>
      </article>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rating < 1) {
      setError(t('review_pick_rating', lang));
      return;
    }
    setBusy(true);
    setError('');
    const res = await api.submitReview(token, { productId: item.productId, rating, body, author, website });
    setBusy(false);
    if (res.ok || res.error === 'already_reviewed') onSent();
    else if (res.error === 'links_not_allowed') setError(t('review_err_links', lang));
    else if (res.error === 'invalid_rating') setError(t('review_pick_rating', lang));
    else setError(t('review_err_failed', lang));
  };

  const id = `review-${item.productId}`;
  return (
    <form className="review-form" onSubmit={(e) => void submit(e)} noValidate>
      {head}
      <StarInput
        name={`${id}-rating`}
        value={rating}
        onChange={(n) => {
          setRating(n);
          setError('');
        }}
        legend={t('review_rating_label', lang)}
        starLabel={(n) => tf('review_stars_aria', lang, { n: String(n) })}
      />
      <div className="form-group">
        <label className="form-label" htmlFor={`${id}-body`}>
          {t('review_text_label', lang)}
        </label>
        <textarea
          id={`${id}-body`}
          className="form-textarea"
          rows={4}
          maxLength={2000}
          value={body}
          placeholder={t('review_text_placeholder', lang)}
          onChange={(e) => setBody(e.target.value)}
        />
      </div>
      <div className="form-group">
        <label className="form-label" htmlFor={`${id}-author`}>
          {t('review_name_label', lang)}
        </label>
        <input
          id={`${id}-author`}
          className="form-input"
          maxLength={40}
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
        />
      </div>
      {/* Honeypot: hidden from people, filled in by bots. */}
      <input
        className="hp-field"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
      />
      {error && (
        <p className="review-form-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn-order" disabled={busy}>
        {busy ? t('review_sending', lang) : t('review_submit', lang)}
      </button>
    </form>
  );
};
