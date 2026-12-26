import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import AdminTitles from './AdminTitles.jsx';
import AdminUpload from './AdminUpload.jsx';

const date = (s) => new Date(s).toLocaleString('vi-VN');

// One admin section per route (#/admin, #/admin/titles, ...). Access is checked by AdminLayout.
export default function Admin({ section }) {
  if (section === 'titles') return <AdminTitles />;
  if (section === 'upload') return <AdminUpload />;
  if (section === 'comments') return <Comments />;
  if (section === 'contacts') return <Contacts />;
  return <Overview />;
}

// Loads one admin endpoint; reload() refetches.
function useAdminData(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const reload = () => api(path).then(setData).catch((e) => setError(e.message));
  useEffect(() => { reload(); }, [path]);
  return [data, error, reload];
}

function Overview() {
  const [stats, error] = useAdminData('/api/admin/stats');
  if (error) return <p className="error">{error}</p>;
  if (!stats) return <p className="muted">Đang tải...</p>;
  return (
    <section>
      <h1>Tổng quan</h1>
      <div className="stat-cards">
        <Stat label="Lượt xem website" value={stats.views} />
        <Stat label="Truyện" value={stats.titles} />
        <Stat label="Người dùng" value={stats.users} />
        <Stat label="Bình luận" value={stats.comments} />
      </div>
      <h2 className="section-title">Xem nhiều nhất</h2>
      <ol className="top-list">
        {stats.top.map((t) => (
          <li key={t.id}><a href={`#/title/${t.id}`}>{t.name}</a><span className="muted">{t.views.toLocaleString('vi-VN')} lượt xem</span></li>
        ))}
      </ol>
    </section>
  );
}

function Comments() {
  const [comments, error, reload] = useAdminData('/api/admin/comments');

  async function remove(id) {
    if (!confirm('Xoá bình luận này?')) return;
    await api(`/api/comments/${id}`, { method: 'DELETE' }).catch((e) => alert(e.message));
    reload();
  }

  if (error) return <p className="error">{error}</p>;
  if (!comments) return <p className="muted">Đang tải...</p>;
  return (
    <section>
      <h1>Bình luận ({comments.length})</h1>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Truyện</th><th>Người gửi</th><th>Nội dung</th><th>Chương</th><th>Thời gian</th><th /></tr></thead>
          <tbody>
            {comments.map((c) => (
              <tr key={c.id}>
                <td><a href={`#/title/${c.title_id}`}>{c.title_name}</a></td>
                <td>{c.name}<br /><span className="muted">{c.email}</span></td>
                <td className="cell-text">{c.content}</td>
                <td className="nowrap">{c.chapter_id ? `Chương ${c.chapter_number} (${c.chapter_language.toUpperCase()})` : '—'}</td>
                <td className="nowrap">{date(c.created_at)}</td>
                <td><button className="btn btn-danger btn-sm" onClick={() => remove(c.id)}>Xoá</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Contacts() {
  const [contacts, error] = useAdminData('/api/admin/contacts');
  if (error) return <p className="error">{error}</p>;
  if (!contacts) return <p className="muted">Đang tải...</p>;
  return (
    <section>
      <h1>Ý kiến liên hệ ({contacts.length})</h1>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Họ tên</th><th>Email</th><th>Nội dung</th><th>Thời gian</th></tr></thead>
          <tbody>
            {contacts.map((m) => (
              <tr key={m.id}>
                <td>{m.name}</td>
                <td><a href={`mailto:${m.email}`}>{m.email}</a></td>
                <td className="cell-text">{m.message}</td>
                <td className="nowrap">{date(m.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const Stat = ({ label, value }) => (
  <div className="stat"><span className="muted">{label}</span><b>{value.toLocaleString('vi-VN')}</b></div>
);
