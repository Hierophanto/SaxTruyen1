import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { loadProgress } from '../lib/progress.js';
import { Cover, TYPE_LABEL } from '../components/TitleCard.jsx';
import StarRating from '../components/StarRating.jsx';
import CommentSection from '../components/CommentSection.jsx';
import NotFound from './NotFound.jsx';

const average = (comments) =>
  comments.length ? Math.round((comments.reduce((s, c) => s + c.rating, 0) / comments.length) * 10) / 10 : null;

export default function TitleDetail({ id, user }) {
  const [title, setTitle] = useState(null);
  const [comments, setComments] = useState([]);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState('chapters');
  const [expanded, setExpanded] = useState(false);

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

  const first = title.chapters[0];
  const saved = loadProgress()[id];
  const resume = saved && title.chapters.find((c) => c.id === saved.chapterId);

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
            <p className="detail-stats">
              <StarRating value={average(comments)} />
              <span>{title.views.toLocaleString('vi-VN')} lượt xem</span>
              <span>{comments.length} bình luận</span>
            </p>
            <div className="detail-actions">
              {resume && <a className="btn btn-primary" href={`#/read/${resume.id}`}>Đọc tiếp: Chương {resume.number}</a>}
              {first && <a className={`btn ${resume ? 'btn-ghost' : 'btn-primary'}`} href={`#/read/${first.id}`}>Đọc từ đầu</a>}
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
        <button role="tab" aria-selected={tab === 'chapters'} onClick={() => setTab('chapters')}>Chương ({title.chapters.length})</button>
        <button role="tab" aria-selected={tab === 'comments'} onClick={() => setTab('comments')}>Bình luận ({comments.length})</button>
      </div>

      {tab === 'chapters' ? (
        title.chapters.length ? (
          <ul className="chapter-list">
            {title.chapters.map((c) => (
              <li key={c.id}><a href={`#/read/${c.id}`}><b>Chương {c.number}</b><span>{c.name}</span></a></li>
            ))}
          </ul>
        ) : <p className="muted">Chưa có chương</p>
      ) : (
        <CommentSection titleId={id} user={user} comments={comments} onPosted={loadComments} />
      )}
    </article>
  );
}
