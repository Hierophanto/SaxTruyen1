import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { getCookie, setCookie } from '../lib/cookie.js';
import { Cover } from './TitleCard.jsx';

const AD_DELAY_MS = 60_000; // rubric: popup 1 minute after the home page opens
const ONE_YEAR = 31536000;

export default function AdPopup() {
  const [title, setTitle] = useState(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (getCookie('hideAd') === '1') return; // closed before -> never again
    api('/api/titles/featured').then(setTitle).catch(() => {});
    const timer = setTimeout(() => setShow(true), AD_DELAY_MS);
    return () => clearTimeout(timer); // leaving Home cancels it
  }, []);

  if (!show || !title) return null;

  function close() {
    setCookie('hideAd', '1', ONE_YEAR);
    setShow(false);
  }

  return (
    <div className="ad-overlay">
      <div className="ad-box" role="dialog" aria-modal="true" aria-labelledby="ad-title">
        <button className="icon-btn ad-close" aria-label="Đóng" onClick={close}>✕</button>
        <Cover title={title} className="ad-cover" />
        <div>
          <p className="kicker">Gợi ý cho bạn</p>
          <h2 id="ad-title">{title.name}</h2>
          <p className="muted ad-desc">{title.description}</p>
          <a className="btn btn-primary" href={`#/title/${title.id}`} onClick={() => setShow(false)}>Đọc ngay</a>
        </div>
      </div>
    </div>
  );
}
