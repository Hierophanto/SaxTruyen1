import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { TYPE_LABEL } from '../components/TitleCard.jsx';

// Title CRUD + chapter editor. onChange lets the dashboard refresh its stats.
export default function AdminTitles({ onChange }) {
  const [titles, setTitles] = useState([]);
  const [editing, setEditing] = useState(null); // null = closed, {} = new, title = edit
  const [chaptersOf, setChaptersOf] = useState(null);
  const [error, setError] = useState('');

  const load = () => api('/api/titles').then(setTitles).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  async function save(e) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    try {
      if (editing.id) await api(`/api/titles/${editing.id}`, { method: 'PUT', body });
      else await api('/api/titles', { method: 'POST', body });
      setEditing(null);
      setError('');
      load();
      onChange();
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(t) {
    if (!confirm(`Xoá "${t.name}" cùng toàn bộ chương và bình luận?`)) return;
    await api(`/api/titles/${t.id}`, { method: 'DELETE' }).catch((e) => alert(e.message));
    if (chaptersOf?.id === t.id) setChaptersOf(null);
    load();
    onChange();
  }

  return (
    <>
      <div className="section-head">
        <h2 className="section-title">Truyện ({titles.length})</h2>
        <button className="btn btn-primary btn-sm" onClick={() => setEditing({})}>+ Thêm truyện</button>
      </div>

      {editing && (
        <form key={editing.id ?? 'new'} className="form admin-form" onSubmit={save}>
          <h3>{editing.id ? `Sửa: ${editing.name}` : 'Thêm truyện mới'}</h3>
          <div className="form-row">
            <label>Loại
              <select name="type" defaultValue={editing.type ?? 'comic'}>
                <option value="comic">Truyện tranh</option>
                <option value="book">Truyện chữ</option>
              </select>
            </label>
            <label>Tên truyện<input name="name" required maxLength={200} defaultValue={editing.name} /></label>
            <label>Tác giả<input name="author" maxLength={255} defaultValue={editing.author} /></label>
            <label>Ảnh bìa (URL)<input name="cover_url" maxLength={255} placeholder="VD: /images/cover-1.png" defaultValue={editing.cover_url} /></label>
          </div>
          <label>Mô tả<textarea name="description" maxLength={5000} defaultValue={editing.description} /></label>
          {error && <p className="error">{error}</p>}
          <div className="form-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>Huỷ</button>
            <button className="btn btn-primary">Lưu</button>
          </div>
        </form>
      )}

      <div className="table-wrap">
        <table>
          <thead><tr><th>Tên</th><th>Loại</th><th>Lượt xem</th><th /></tr></thead>
          <tbody>
            {titles.map((t) => (
              <tr key={t.id}>
                <td><a href={`#/title/${t.id}`}>{t.name}</a></td>
                <td className="nowrap">{TYPE_LABEL[t.type]}</td>
                <td>{t.views.toLocaleString('vi-VN')}</td>
                <td className="actions">
                  <button className="btn btn-sm" onClick={() => setEditing(t)}>Sửa</button>
                  <button className="btn btn-sm" onClick={() => setChaptersOf(t)}>Chương</button>
                  <button className="btn btn-danger btn-sm" onClick={() => remove(t)}>Xoá</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {chaptersOf && <ChapterEditor key={chaptersOf.id} title={chaptersOf} onClose={() => setChaptersOf(null)} />}
    </>
  );
}

function ChapterEditor({ title, onClose }) {
  const [chapters, setChapters] = useState([]);
  const [editing, setEditing] = useState(null); // null = closed, {} = new, chapter (with content) = edit
  const [error, setError] = useState('');

  // ponytail: reuses the public detail endpoint, so opening this panel counts one title view.
  const load = () => api(`/api/titles/${title.id}`).then((t) => setChapters(t.chapters)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const nextNumber = chapters.reduce((max, c) => Math.max(max, c.number), 0) + 1;

  async function edit(c) {
    try {
      setEditing(await api(`/api/chapters/${c.id}`));
    } catch (err) {
      setError(err.message);
    }
  }

  async function save(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = { number: Number(f.get('number')), name: f.get('name'), content: f.get('content') };
    try {
      if (editing.id) await api(`/api/chapters/${editing.id}`, { method: 'PUT', body });
      else await api(`/api/titles/${title.id}/chapters`, { method: 'POST', body });
      setEditing(null);
      setError('');
      load();
    } catch (err) {
      setError(err.status === 409 ? 'Số chương đã tồn tại' : err.message);
    }
  }

  async function remove(c) {
    if (!confirm(`Xoá "Chương ${c.number}: ${c.name}"?`)) return;
    await api(`/api/chapters/${c.id}`, { method: 'DELETE' }).catch((e) => alert(e.message));
    load();
  }

  return (
    <div className="chapter-editor">
      <div className="section-head">
        <h3>Chương của “{title.name}”</h3>
        <div className="actions">
          <button className="btn btn-primary btn-sm" onClick={() => setEditing({})}>+ Thêm chương</button>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>Đóng</button>
        </div>
      </div>

      {error && <p className="error">{error}</p>}

      {editing && (
        <form key={editing.id ?? 'new'} className="form admin-form" onSubmit={save}>
          <div className="form-row">
            <label>Số chương<input name="number" type="number" min={1} required defaultValue={editing.number ?? nextNumber} /></label>
            <label>Tên chương<input name="name" required maxLength={200} defaultValue={editing.name ?? `Chương ${nextNumber}`} /></label>
          </div>
          <label>Nội dung
            <textarea name="content" required rows={10} defaultValue={editing.content}
              placeholder={title.type === 'comic' ? 'Mỗi dòng một đường dẫn ảnh, VD: /images/page-1.png' : 'Nội dung chương (cách đoạn bằng một dòng trống)'} />
          </label>
          <div className="form-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)}>Huỷ</button>
            <button className="btn btn-primary">Lưu chương</button>
          </div>
        </form>
      )}

      {chapters.length === 0 && <p className="muted">Chưa có chương</p>}
      <ul className="chapter-list">
        {chapters.map((c) => (
          <li key={c.id} className="chapter-row">
            <a href={`#/read/${c.id}`}><b>Chương {c.number}</b><span>{c.name}</span></a>
            <span className="actions">
              <button className="btn btn-sm" onClick={() => edit(c)}>Sửa</button>
              <button className="btn btn-danger btn-sm" onClick={() => remove(c)}>Xoá</button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
