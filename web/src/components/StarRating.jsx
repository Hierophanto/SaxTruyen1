import { starParts } from '../lib/rating.js';

// Display mode: <StarRating value={4.5} /> (half stars). Input mode: <StarRating value={n} onChange={setN} label="..." />.
export default function StarRating({ value, onChange, label = 'Đánh giá' }) {
  if (onChange) {
    return (
      <div className="stars-input" role="group" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" aria-label={`${n} sao`} aria-pressed={n === value}
            className={n <= value ? 'on' : ''} onClick={() => onChange(n)}>★</button>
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
