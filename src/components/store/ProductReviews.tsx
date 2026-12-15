import { useEffect, useState } from 'react';
import { api, type ProductReviews as Reviews } from '../../services/api';
import { useLang } from '../../store/useLang';
import { t, tf } from '../../i18n/translations';
import { Stars } from '../common/Stars';
import type { Lang } from '../../types';

const LOCALES: Record<Lang, string> = { gr: 'el-GR', en: 'en-GB', fr: 'fr-FR', de: 'de-DE', es: 'es-ES' };

const countLabel = (n: number, lang: Lang) =>
  n === 1 ? t('reviews_count_one', lang) : tf('reviews_count', lang, { n: String(n) });

/** A product's published reviews, all from verified buyers. The same ones are in its structured data. */
export const ProductReviews = ({ productId }: { productId: string }) => {
  const lang = useLang((s) => s.lang);
  const [data, setData] = useState<Reviews | null>(null);

  useEffect(() => {
    let live = true;
    setData(null);
    void api.productReviews(productId).then((res) => {
      if (live && res.ok) setData(res.data);
    });
    return () => {
      live = false;
    };
  }, [productId]);

  // Nothing at all while loading or if the request fails: the product page stands on its own.
  if (!data) return null;

  const date = (iso: string) =>
    new Date(iso).toLocaleDateString(LOCALES[lang], { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <section className="product-reviews" aria-labelledby="product-reviews-title">
      <div className="product-reviews-head">
        <h2 className="section-title" id="product-reviews-title">
          {t('reviews_heading', lang)}
        </h2>
        {data.count > 0 && data.average !== null && (
          <p className="product-reviews-summary">
            <Stars value={data.average} label={tf('review_stars_aria', lang, { n: data.average.toFixed(1) })} />
            <strong>{data.average.toFixed(1)}</strong>
            <span>· {countLabel(data.count, lang)}</span>
          </p>
        )}
      </div>
      {data.reviews.length === 0 ? (
        <p className="product-reviews-empty">{t('reviews_none', lang)}</p>
      ) : (
        <ul className="product-review-list">
          {data.reviews.map((r) => (
            <li key={r.id} className="product-review">
              <div className="product-review-top">
                <Stars value={r.rating} label={tf('review_stars_aria', lang, { n: String(r.rating) })} />
                <span className="product-review-verified">{t('review_verified', lang)}</span>
              </div>
              {r.body && <p className="product-review-body">{r.body}</p>}
              <p className="product-review-meta">
                {r.author} · <time dateTime={r.createdAt}>{date(r.createdAt)}</time>
              </p>
              {r.reply && (
                <div className="product-review-reply">
                  <strong>{t('review_shop_reply', lang)}</strong>
                  <p>{r.reply}</p>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="product-reviews-how">{t('reviews_how', lang)}</p>
    </section>
  );
};
