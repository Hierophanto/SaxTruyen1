// Display mode: <StarRating value={4.5} />. Input mode: <StarRating value={n} onChange={setN} />.
export default function StarRating({ value, onChange }) {
  if (onChange) {
    return (
      <div className="stars-input" role="group" aria-label="Đánh giá">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" aria-label={`${n} sao`} aria-pressed={n === value}
            className={n <= value ? 'on' : ''} onClick={() => onChange(n)}>★</button>
        ))}
      </div>
    );
  }
  if (value === null || value === undefined) return <span className="stars muted">Chưa có đánh giá</span>;
  const full = Math.round(value);
  return (
    <span className="stars" aria-label={`${value} trên 5 sao`}>
      <span className="on">{'★'.repeat(full)}</span>
      {'★'.repeat(5 - full)} <b>{value}</b>
    </span>
  );
}
