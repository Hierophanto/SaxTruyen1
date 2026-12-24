import { useEffect, useState } from 'react';
import { Cover } from './TitleCard.jsx';

// Home hero carousel of the most-viewed titles: auto-advances every 6 s; a manual pick restarts the timer.
export default function Spotlight({ titles }) {
  const [index, setIndex] = useState(0);
  const count = titles.length;

  useEffect(() => {
    if (count < 2) return;
    const timer = setTimeout(() => setIndex((index + 1) % count), 6000);
    return () => clearTimeout(timer);
  }, [index, count]);

  const t = titles[index];
  if (!t) return null;
  const go = (step) => setIndex((index + step + count) % count);
  const href = `#/title/${t.id}`;

  return (
    <section className="spotlight" aria-label="Truyện phổ biến" aria-roledescription="carousel">
      <div className="spot-bg" style={{ backgroundImage: t.cover_url ? `url("${t.cover_url}")` : 'none' }} />
      <h2 className="spot-heading">Truyện phổ biến</h2>
      <div className="spot-content">
        <a href={href} className="spot-cover-link" tabIndex={-1} aria-hidden="true"><Cover title={t} className="spot-cover" /></a>
        <div className="spot-info">
          <a href={href}><h3 className="spot-title">{t.name}</h3></a>
          {t.tags?.length > 0 && (
            <div className="spot-tags">{t.tags.map((g) => <a key={g} href={`#/?tag=${encodeURIComponent(g)}`}>{g}</a>)}</div>
          )}
          <p className="spot-desc">{t.description}</p>
          <div className="spot-foot">
            <i className="spot-author">{t.author}</i>
            <b className="spot-no">TOP {index + 1}</b>
            {count > 1 && (
              <>
                <button className="spot-nav" aria-label="Truyện trước" onClick={() => go(-1)}>‹</button>
                <button className="spot-nav" aria-label="Truyện sau" onClick={() => go(1)}>›</button>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
