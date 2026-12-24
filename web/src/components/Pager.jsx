// Page buttons: ‹ 1 2 3 ›. Hidden when everything fits on one page.
export default function Pager({ page, pages, onPage }) {
  if (pages < 2) return null;
  return (
    <nav className="pager" aria-label="Phân trang">
      <button disabled={page === 1} aria-label="Trang trước" onClick={() => onPage(page - 1)}>‹</button>
      {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
        <button key={n} aria-current={n === page ? 'page' : undefined} onClick={() => onPage(n)}>{n}</button>
      ))}
      <button disabled={page === pages} aria-label="Trang sau" onClick={() => onPage(page + 1)}>›</button>
    </nav>
  );
}
