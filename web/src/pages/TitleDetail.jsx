import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { readIds } from '../lib/reads.js';
import { Cover, TYPE_LABEL } from '../components/TitleCard.jsx';
import StarRating from '../components/StarRating.jsx';
import CommentSection from '../components/CommentSection.jsx';
import NotFound from './NotFound.jsx';

export const STATUS_LABEL = { reading: 'Đang đọc', plan: 'Dự định đọc', completed: 'Đã đọc xong', dropped: 'Bỏ dở' };
const LANG_LABEL = { vi: 'Tiếng Việt', en: 'English' };

const average = (comments) =>
  comments.length ? Math.round((comments.reduce((s, c) => s + c.rating, 0) / comments.length) * 10) / 10 : null;

export default function TitleDetail({ id, user }) {
  const [title, setTitle] = useState(null);
  const [comments, setComments] = useState([]);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState('chapters');
  const [expanded, setExpanded] = useState(false);
  const [lang, setLang] = useState(''); // '' = all languages

  const loadComments = () => api(`/api/titles/${id}/comments`).then(setComments).catch(() => {});

  useEffect(() => {
    setTitle(null);
    setError(null);
    api(`/api/titles/${id}`).then(setTitle).catch(setError); // counts one view
    loadComments();
  }, [id]);

  if (error?.status === 404) return <NotFound />;
  if (error) return <p className="error">{error.message}</p>;
  if (!title) return <p className="muted">Đang tải...</p>;

  const first = title.chapters[0]; // the API lists Vietnamese chapters first
  const languages = [...new Set(title.chapters.map((c) => c.language))];
  const chapters = lang ? title.chapters.filter((c) => c.language === lang) : title.chapters;
  // Logged in (or still checking): the server's read marks for this account. Guest: the browser's.
  const read = new Set(user === null ? readIds() : title.read_ids);

  async function setStatus(status) {
    try {
      await api(`/api/library/${id}`, { method: 'PUT', body: { status: status || null } });
      setTitle({ ...title, my: status ? { status } : null });
    } catch (e) {
      alert(e.message);
    }
  }

  return (
    <article className="detail">
      <header className="detail-banner">
        <div className="spot-bg" style={{ backgroundImage: title.cover_url ? `url("${title.cover_url}")` : 'none' }} />
        <div className="detail-head">
          <Cover title={title} className="detail-cover" />
          <div className="detail-info">
            <span className={`badge badge-${title.type}`}>{TYPE_LABEL[title.type]}</span>
            <h1 className="detail-title">{title.name}</h1>
            <p className="muted">{title.author || 'Chưa rõ tác giả'}</p>
            {title.tags.length > 0 && (
              <p className="tags">
                {title.tags.map((t) => <a key={t.id} className="chip" href={`#/?tag=${encodeURIComponent(t.name)}`}>{t.name}</a>)}
              </p>
            )}
            <p className="detail-stats">
              <StarRating value={average(comments)} />
              <span>{title.views.toLocaleString('vi-VN')} lượt xem</span>
              <span>{comments.length} bình luận</span>
            </p>
            <div className="detail-actions">
              {first && <a className="btn btn-primary" href={`#/read/${first.id}`}>Đọc từ đầu</a>}
              {user ? (
                <select className="sort" aria-label="Thư viện" value={title.my?.status ?? ''} onChange={(e) => setStatus(e.target.value)}>
                  <option value="">{title.my ? 'Xoá khỏi thư viện' : 'Thêm vào thư viện'}</option>
                  {Object.entries(STATUS_LABEL).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                </select>
              ) : user === null && <a className="btn btn-ghost" href="#/login">Thêm vào thư viện</a>}
            </div>
          </div>
        </div>
      </header>

      {title.description && (
        <section className="detail-desc">
          <p className={expanded ? '' : 'clamp-4'}>{title.description}</p>
          <button className="link-btn" onClick={() => setExpanded(!expanded)}>{expanded ? 'Thu gọn' : 'Xem thêm'}</button>
        </section>
      )}

      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'chapters'} onClick={() => setTab('chapters')}>Chương ({chapters.length})</button>
        <button role="tab" aria-selected={tab === 'comments'} onClick={() => setTab('comments')}>Bình luận ({comments.length})</button>
      </div>

      {tab === 'chapters' ? (
        title.chapters.length ? (
          <>
            {languages.length > 1 && (
              <div className="chips" role="group" aria-label="Ngôn ngữ">
                {[['', 'Tất cả'], ...languages.map((l) => [l, LANG_LABEL[l]])].map(([v, label]) => (
                  <button key={v} className="chip" aria-pressed={lang === v} onClick={() => setLang(v)}>{label}</button>
                ))}
              </div>
            )}
            <ul className="chapter-list">
              {chapters.map((c) => (
                <li key={c.id}>
                  <a href={`#/read/${c.id}`} className={read.has(c.id) ? 'read' : undefined}>
                    <b>Chương {c.number}</b>
                    <span>{c.name}</span>
                    {languages.length > 1 && <span className="lang">{c.language.toUpperCase()}</span>}
                    {read.has(c.id) && <span className="sr-only">(đã đọc)</span>}
                  </a>
                </li>
              ))}
            </ul>
          </>
        ) : <p className="muted">Chưa có chương</p>
      ) : (
        <CommentSection titleId={id} user={user} comments={comments} onPosted={loadComments} />
      )}
    </article>
  );
}
