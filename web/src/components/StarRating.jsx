import { useState } from 'react';
import { starParts } from '../lib/rating.js';

// Display mode: <StarRating value={4.5} /> (half stars). Input mode: <StarRating value={n} onChange={setN} label="..." />,
// where the left half of star n gives n - 0.5.
export default function StarRating({ value, onChange, label = 'Đánh giá' }) {
  const [hover, setHover] = useState(null);
  if (onChange) {
    const shown = hover ?? value;
    const at = (e, n) => {
      const box = e.currentTarget.getBoundingClientRect();
      return e.clientX - box.left < box.width / 2 ? n - 0.5 : n;
    };
    return (
      <div className="stars-input" role="group" aria-label={label} onMouseLeave={() => setHover(null)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" aria-label={`${n} sao`} aria-pressed={n === value}
            className={n <= shown ? 'on' : n - 0.5 === shown ? 'half' : ''}
            onMouseMove={(e) => setHover(at(e, n))}
            onClick={(e) => onChange(e.detail ? at(e, n) : n)}>★</button>
        ))}
      </div>
    );
  }
  const parts = starParts(value);
  if (!parts) return <span className="stars" aria-label="Chưa có đánh giá">★★★★★</span>;
  return (
    <span className="stars" aria-label={`${value} trên 5 sao`}>
      <span className="on">{'★'.repeat(parts.full)}</span>
      {parts.half > 0 && <span className="half">★</span>}
      {'★'.repeat(parts.empty)} <b>{value}</b>
    </span>
  );
}
