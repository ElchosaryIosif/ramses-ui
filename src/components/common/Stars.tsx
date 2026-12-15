import { useState } from 'react';

/** Read-only stars, e.g. ★★★★☆ for 4.2. */
export const Stars = ({ value, label, className = '' }: { value: number; label: string; className?: string }) => {
  const full = Math.round(value);
  return (
    <span className={`stars ${className}`} role="img" aria-label={label}>
      <span aria-hidden="true">
        {'★'.repeat(full)}
        <span className="stars-empty">{'★'.repeat(5 - full)}</span>
      </span>
    </span>
  );
};

/** Picking 1–5 stars: a radio group, so it works with the keyboard and screen readers. */
export const StarInput = ({
  value,
  onChange,
  name,
  legend,
  starLabel,
}: {
  value: number;
  onChange: (n: number) => void;
  name: string;
  legend: string;
  starLabel: (n: number) => string;
}) => {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <fieldset className="star-input" onMouseLeave={() => setHover(0)}>
      <legend className="form-label">{legend}</legend>
      <div className="star-input-row">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className={n <= shown ? 'on' : ''} onMouseEnter={() => setHover(n)}>
            <input
              type="radio"
              name={name}
              value={n}
              checked={value === n}
              onChange={() => onChange(n)}
              aria-label={starLabel(n)}
            />
            <span aria-hidden="true">★</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
};
