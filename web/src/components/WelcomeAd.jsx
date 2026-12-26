import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { Cover } from './TitleCard.jsx';

// Big ad when the site opens: our own most viewed titles (house ad, no paid ads). Once per tab.
// Separate from the rubric's 1-minute cookie popup on Home (AdPopup).
export default function WelcomeAd() {
  const [top, setTop] = useState(null);

  useEffect(() => {
    if (sessionStorage.getItem('welcomeAd')) return;
    api('/api/titles').then((list) => setTop([...list].sort((a, b) => b.views - a.views).slice(0, 4))).catch(() => {});
  }, []);

  useEffect(() => {
    if (!top) return;
    const onKey = (e) => e.key === 'Escape' && close();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [top]);

  function close() {
    sessionStorage.setItem('welcomeAd', '1');
    setTop(null);
  }

  if (!top?.length) return null;
  const [first, ...more] = top;
  return (
    <div className="welcome-ad" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="welcome-box" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
        <button className="welcome-close" aria-label="Đóng quảng cáo" onClick={close}>✕</button>
        <div className="welcome-hero" style={first.cover_url ? { '--bg': `url("${first.cover_url}")` } : undefined}>
          <Cover title={first} className="welcome-cover" />
          <div>
            <p className="kicker">SaxTruyen · Hot nhất hôm nay</p>
            <h2 id="welcome-title">{first.name}</h2>
            <p className="welcome-desc">{first.description}</p>
            <a className="btn btn-primary" href={`#/title/${first.id}`} onClick={close}>Đọc ngay</a>
          </div>
        </div>
        <div className="welcome-more">
          {more.map((t) => (
            <a key={t.id} href={`#/title/${t.id}`} onClick={close}>
              <Cover title={t} className="welcome-thumb" />
              <span>{t.name}</span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
