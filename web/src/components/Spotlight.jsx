import { useEffect, useState } from 'react';
import { Cover, TYPE_LABEL } from './TitleCard.jsx';

// Home hero carousel: auto-advances every 5 s; a manual pick restarts the timer.
export default function Spotlight({ titles }) {
  const [index, setIndex] = useState(0);
  const count = titles.length;

  useEffect(() => {
    if (count < 2) return;
    const timer = setTimeout(() => setIndex((index + 1) % count), 5000);
    return () => clearTimeout(timer);
  }, [index, count]);

  const t = titles[index];
  if (!t) return null;
  const go = (step) => setIndex((index + step + count) % count);

  return (
    <section className="spotlight" aria-label="Truyện nổi bật" aria-roledescription="carousel">
      <div className="spot-bg" style={{ backgroundImage: t.cover_url ? `url("${t.cover_url}")` : 'none' }} />
      <div className="spot-content">
        <Cover title={t} className="spot-cover" />
        <div className="spot-info">
          <p className="kicker">Truyện nổi bật · #{index + 1}</p>
          <h2 className="spot-title">{t.name}</h2>
          <p className="muted">{t.author} · <span className={`badge badge-${t.type}`}>{TYPE_LABEL[t.type]}</span></p>
          <p className="spot-desc">{t.description}</p>
          <a className="btn btn-primary" href={`#/title/${t.id}`}>Đọc ngay</a>
        </div>
      </div>
      {count > 1 && (
        <>
          <button className="spot-nav prev" aria-label="Truyện trước" onClick={() => go(-1)}>‹</button>
          <button className="spot-nav next" aria-label="Truyện sau" onClick={() => go(1)}>›</button>
          <div className="dots">
            {titles.map((x, n) => (
              <button key={x.id} aria-label={`Truyện ${n + 1}`} className={n === index ? 'on' : ''} onClick={() => setIndex(n)} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
