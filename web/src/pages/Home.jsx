import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { filterTitles, sortTitles } from '../lib/search.js';
import TitleCard, { Cover, TYPE_LABEL } from '../components/TitleCard.jsx';
import Spotlight from '../components/Spotlight.jsx';
import AdPopup from '../components/AdPopup.jsx';

export default function Home({ search, type, tag }) {
  const [titles, setTitles] = useState(null);
  const [error, setError] = useState('');
  const [sort, setSort] = useState('new');

  // ponytail: one fetch, filter on the client; paginate server-side if titles grow into the thousands.
  useEffect(() => {
    api('/api/titles').then(setTitles).catch((e) => setError(e.message));
  }, []);

  if (error) return <p className="error">{error}</p>;
  if (!titles) return <p className="muted">Đang tải...</p>;

  const popular = sortTitles(titles, 'views').slice(0, 10);
  const filtering = search.trim() || type || tag;
  const results = sortTitles(filterTitles(titles, search, type, tag), sort);
  const sortSelect = (
    <select className="sort" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sắp xếp">
      <option value="new">Mới nhất</option>
      <option value="views">Xem nhiều</option>
      <option value="rating">Đánh giá cao</option>
    </select>
  );
  const heading = search.trim() ? `Kết quả cho “${search.trim()}”` : tag ? `Thể loại: ${tag}` : TYPE_LABEL[type];

  return (
    <div className="home">
      {!filtering && <Spotlight titles={popular} />}
      <div className="home-main">
        {filtering ? (
          <section>
            <div className="section-head">
              <h1>{heading} {tag && <a className="link-btn" href="#/">Bỏ lọc</a>}</h1>
              {sortSelect}
            </div>
            {results.length
              ? <div className="grid">{results.map((t) => <TitleCard key={t.id} title={t} />)}</div>
              : <p className="muted">Không tìm thấy truyện</p>}
          </section>
        ) : (
          <>
            <section>
              <h2 className="section-title">Mới cập nhật</h2>
              <div className="row-scroll">{titles.slice(0, 6).map((t) => <TitleCard key={t.id} title={t} />)}</div>
            </section>
            <section>
              <div className="section-head"><h2 className="section-title">Tất cả truyện</h2>{sortSelect}</div>
              <div className="grid">{results.map((t) => <TitleCard key={t.id} title={t} />)}</div>
            </section>
          </>
        )}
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
