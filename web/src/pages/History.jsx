import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { timeAgo } from '../lib/time.js';
import { chapterName } from '../lib/chapter.js';
import { Cover } from '../components/TitleCard.jsx';

// The logged-in user's last 100 chapter reads, newest first.
export default function History({ user }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) api('/api/history').then(setItems).catch((e) => setError(e.message));
  }, [user]);

  if (user === undefined) return <p className="muted">Đang tải...</p>;
  if (!user) {
    return (
      <section className="empty-page">
        <h1>Lịch sử đọc</h1>
        <p className="muted">Đăng nhập để xem lại các chương bạn đã đọc.</p>
        <a href="#/login" className="btn btn-primary">Đăng nhập</a>
      </section>
    );
  }
  if (error) return <p className="error">{error}</p>;
  if (!items) return <p className="muted">Đang tải...</p>;

  return (
    <section>
      <h1>Lịch sử đọc</h1>
      {items.length === 0 ? <p className="muted">Bạn chưa đọc chương nào.</p> : (
        <ul className="history">
          {items.map((h) => (
            <li key={h.chapter_id}>
              <a href={`#/title/${h.title_id}`} tabIndex={-1} aria-hidden="true"><Cover title={h} className="rank-cover" /></a>
              <div>
                <a href={`#/title/${h.title_id}`}><b className="clamp-2">{h.name}</b></a>
                <a href={`#/read/${h.chapter_id}`} className="history-chapter">
                  Chương {h.number}{h.language === 'en' ? ' (EN)' : ''}{chapterName({ number: h.number, name: h.chapter_name }) ? ` · ${h.chapter_name}` : ''}
                </a>
              </div>
              <time className="muted" dateTime={h.read_at}>{timeAgo(h.read_at)}</time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
