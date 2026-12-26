import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { Cover, STATUS_LABEL } from '../components/TitleCard.jsx';

// The logged-in user's library, grouped by status, with the last chapter they read.
export default function Library({ user }) {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState(''); // '' = all

  useEffect(() => {
    if (user) api('/api/library').then(setItems).catch((e) => setError(e.message));
  }, [user]);

  if (user === undefined) return <p className="muted">Đang tải...</p>;
  if (!user) {
    return (
      <section className="empty-page">
        <h1>Thư viện</h1>
        <p className="muted">Đăng nhập để lưu truyện vào thư viện và theo dõi chương đã đọc.</p>
        <a href="#/login" className="btn btn-primary">Đăng nhập</a>
      </section>
    );
  }
  if (error) return <p className="error">{error}</p>;
  if (!items) return <p className="muted">Đang tải...</p>;

  async function change(item, status) {
    try {
      await api(`/api/library/${item.title_id}`, { method: 'PUT', body: { status: status || null } });
      setItems(status ? items.map((i) => (i.title_id === item.title_id ? { ...i, status } : i)) : items.filter((i) => i !== item));
    } catch (e) {
      alert(e.message);
    }
  }

  const count = (status) => items.filter((i) => !status || i.status === status).length;
  const shown = items.filter((i) => !tab || i.status === tab);

  return (
    <section>
      <h1>Thư viện</h1>
      <div className="tabs" role="tablist">
        {[['', 'Tất cả'], ...Object.entries(STATUS_LABEL)].map(([value, label]) => (
          <button key={value} role="tab" aria-selected={tab === value} onClick={() => setTab(value)}>{label} ({count(value)})</button>
        ))}
      </div>
      {shown.length === 0 && <p className="muted">Chưa có truyện nào. Mở một truyện và chọn “Thêm vào thư viện”.</p>}
      <div className="grid">
        {shown.map((item) => (
          <article key={item.title_id} className="card library-card">
            <a href={`#/title/${item.title_id}`}>
              <div className="card-cover"><Cover title={item} /></div>
              <h3 className="card-title">{item.name}</h3>
            </a>
            {item.last_chapter_id
              ? <a className="muted" href={`#/read/${item.last_chapter_id}`}>Đã đọc: Chương {item.last_chapter_number} ({item.last_chapter_language.toUpperCase()})</a>
              : <span className="muted">Chưa đọc chương nào</span>}
            {item.new_chapters > 0 && <a className="new-chapters" href={`#/read/${item.next_chapter_id}`}>+{item.new_chapters} chương mới</a>}
            <select className="sort" aria-label={`Trạng thái: ${item.name}`} value={item.status} onChange={(e) => change(item, e.target.value)}>
              {Object.entries(STATUS_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              <option value="">Xoá khỏi thư viện</option>
            </select>
          </article>
        ))}
      </div>
    </section>
  );
}
