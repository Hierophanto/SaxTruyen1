import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { filterTitles, sortTitles, tagFilter, paginate } from '../lib/search.js';
import TitleCard, { Cover, TYPE_LABEL } from '../components/TitleCard.jsx';
import Spotlight from '../components/Spotlight.jsx';
import Pager from '../components/Pager.jsx';
import AdPopup from '../components/AdPopup.jsx';

const TAG_STATE_LABEL = { in: 'Có', out: 'Không có', '': 'Bất kỳ' };

export default function Home({ search, type, tag }) {
  const [titles, setTitles] = useState(null);
  const [error, setError] = useState('');
  // Browse state lives in this history entry too, so Back from a title restores it.
  // A new visit (link, #/?tag=) is a new entry with no state: a fresh page.
  const saved = history.state?.browse;
  const [sort, setSort] = useState(saved?.sort ?? 'new');
  const [page, setPage] = useState(saved?.page ?? 1);
  // Tag filter: each tag is any -> include -> exclude -> any. A #/?tag= link starts it with that tag included.
  const [include, setInclude] = useState(saved?.include ?? (tag ? [tag] : []));
  const [exclude, setExclude] = useState(saved?.exclude ?? []);
  const [searched, setSearched] = useState(search);
  if (search !== searched) {
    // A new search starts at page 1 (set during render: an effect would also reset a restored page on mount).
    setSearched(search);
    setPage(1);
  }

  // ponytail: one fetch, filter on the client; paginate server-side if titles grow into the thousands.
  useEffect(() => {
    api('/api/titles').then(setTitles).catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    history.replaceState({ ...history.state, browse: { sort, page, include, exclude } }, '');
  }, [sort, page, include, exclude]);

  if (error) return <p className="error">{error}</p>;
  if (!titles) return <p className="muted">Đang tải...</p>;

  const popular = sortTitles(titles, 'views').slice(0, 10);
  const allTags = [...new Set(titles.flatMap((t) => t.tags))].sort((a, b) => a.localeCompare(b, 'vi'));
  const filtering = search.trim() || type || include.length || exclude.length;
  const results = sortTitles(tagFilter(filterTitles(titles, search, type), include, exclude), sort);
  const shown = paginate(results, page);

  function cycle(g) {
    setPage(1);
    if (include.includes(g)) {
      setInclude(include.filter((x) => x !== g));
      setExclude([...exclude, g]);
    } else if (exclude.includes(g)) {
      setExclude(exclude.filter((x) => x !== g));
    } else {
      setInclude([...include, g]);
    }
  }
  function clearTags() {
    setPage(1);
    setInclude([]);
    setExclude([]);
    if (tag) location.hash = '#/';
  }
  function goPage(n) {
    setPage(n);
    document.getElementById('browse')?.scrollIntoView();
  }

  const heading = search.trim()
    ? `Kết quả cho “${search.trim()}”`
    : include.length ? `Thể loại: ${include.join(', ')}` : exclude.length ? 'Lọc theo thể loại' : TYPE_LABEL[type] ?? 'Tất cả truyện';
  const tagCount = include.length + exclude.length;
  const Heading = filtering ? 'h1' : 'h2';

  const browse = (
    <section id="browse">
      <div className="section-head">
        {/* A filtered page's main heading is an h1; on the plain home page it's one section among others. */}
        <div className="head-group">
          <Heading className={filtering ? 'browse-title' : 'section-title'}>
            {heading} <span className="muted result-count">{results.length} truyện</span>
          </Heading>
          {tagCount > 0 && <button className="link-btn" onClick={clearTags}>Bỏ lọc</button>}
        </div>
        <select className="sort" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }} aria-label="Sắp xếp">
          <option value="new">Mới thêm</option>
          <option value="updated">Mới cập nhật</option>
          <option value="views">Xem nhiều</option>
          <option value="rating">Đánh giá cao</option>
          <option value="az">Tên A–Z</option>
        </select>
      </div>
      <details className="filters">
        <summary>Bộ lọc thể loại{tagCount ? ` (${tagCount})` : ''}</summary>
        <p className="muted">Bấm để chọn: lần 1 = có thể loại này, lần 2 = không có, lần 3 = bỏ qua.</p>
        <div className="chips">
          {allTags.map((g) => {
            const state = include.includes(g) ? 'in' : exclude.includes(g) ? 'out' : '';
            return (
              <button key={g} className={`chip ${state}`} aria-label={`${g}: ${TAG_STATE_LABEL[state]}`} onClick={() => cycle(g)}>
                {state === 'in' ? '✓ ' : state === 'out' ? '✕ ' : ''}{g}
              </button>
            );
          })}
        </div>
      </details>
      {shown.items.length
        ? <div className="grid">{shown.items.map((t) => <TitleCard key={t.id} title={t} />)}</div>
        : <p className="muted">Không tìm thấy truyện</p>}
      <Pager page={shown.page} pages={shown.pages} onPage={goPage} />
    </section>
  );

  return (
    <div className="home">
      {!filtering && <Spotlight titles={popular} />}
      <div className="home-main">
        {!filtering && (
          <section>
            <h2 className="section-title">Mới cập nhật</h2>
            <div className="row-scroll">{sortTitles(titles, 'updated').slice(0, 12).map((t) => <TitleCard key={t.id} title={t} />)}</div>
          </section>
        )}
        {browse}
      </div>

      <aside className="sidebar" aria-label="Xem nhiều">
        <h2 className="section-title">Xem nhiều</h2>
        <ol className="rank">
          {popular.slice(0, 5).map((t, i) => (
            <li key={t.id}>
              <a href={`#/title/${t.id}`}>
                <span className="rank-no">{i + 1}</span>
                <Cover title={t} className="rank-cover" />
                <span><b className="clamp-2">{t.name}</b><span className="muted">{t.views.toLocaleString('vi-VN')} lượt xem</span></span>
              </a>
            </li>
          ))}
        </ol>
      </aside>

      <AdPopup />
    </div>
  );
}
