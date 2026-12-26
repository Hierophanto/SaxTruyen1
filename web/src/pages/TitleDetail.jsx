import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { readIds } from '../lib/reads.js';
import { filterChapters, orderChapters, sourceLink } from '../lib/search.js';
import { chapterName } from '../lib/chapter.js';
import { timeAgo } from '../lib/time.js';
import TitleCard, { Cover, TYPE_LABEL, STATUS_LABEL } from '../components/TitleCard.jsx';
import StarRating from '../components/StarRating.jsx';
import CommentSection from '../components/CommentSection.jsx';
import NotFound from './NotFound.jsx';

const LANG_LABEL = { vi: 'Tiếng Việt', en: 'English' };

export default function TitleDetail({ id, user }) {
  const [title, setTitle] = useState(null);
  const [comments, setComments] = useState([]);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState('chapters');
  const [expanded, setExpanded] = useState(false);
  const [lang, setLang] = useState(''); // '' = all languages
  const [q, setQ] = useState(''); // chapter search
  const [newestFirst, setNewestFirst] = useState(false);

  const commentsPath = `/api/titles/${id}/comments`;
  const loadComments = () => api(commentsPath).then(setComments).catch(() => {});
  // A series comment also sets the user's rating: refresh the average and "your rating" too.
  // ponytail: re-fetching the title counts one more view; a rating-only endpoint if that matters.
  const onPosted = () => {
    loadComments();
    api(`/api/titles/${id}`).then(setTitle).catch(() => {});
  };

  useEffect(() => {
    setTitle(null);
    setError(null);
    api(`/api/titles/${id}`).then(setTitle).catch(setError); // counts one view
    loadComments();
  }, [id]);

  if (error?.status === 404) return <NotFound />;
  if (error) return <p className="error">{error.message}</p>;
  if (!title) return <p className="muted">Đang tải...</p>;

  // Lowest chapter number, Vietnamese on a tie (the API lists vi first): an imported manga's
  // Vietnamese chapters can start mid-series while English starts at 1.
  const first = title.chapters.reduce((a, c) => (!a || c.number < a.number ? c : a), null);
  const languages = [...new Set(title.chapters.map((c) => c.language))];
  const chapters = lang ? title.chapters.filter((c) => c.language === lang) : title.chapters;
  const found = filterChapters(chapters, q);
  const listed = orderChapters(found, newestFirst);
  const source = sourceLink(title.source);
  // Logged in (or still checking): the server's read marks for this account. Guest: the browser's.
  const read = new Set(user === null ? readIds() : title.read_ids);

  // Phones get the system share sheet; elsewhere the link is copied.
  async function share() {
    const url = location.href;
    if (navigator.share) return navigator.share({ title: title.name, url }).catch(() => {});
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      prompt('Sao chép liên kết:', url); // no clipboard access (plain http on another device)
    }
  }

  async function rate(stars) {
    try {
      setTitle({ ...title, ...(await api(`/api/titles/${id}/rating`, { method: 'PUT', body: { stars } })) });
      loadComments(); // your own comments show your current stars
    } catch (e) {
      alert(e.message);
    }
  }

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
            {source && (
              <p className="muted source">Nguồn: <a href={source.url} target="_blank" rel="noopener noreferrer">{source.label}</a></p>
            )}
            {title.tags.length > 0 && (
              <p className="tags">
                {title.tags.map((t) => <a key={t.id} className="chip" href={`#/?tag=${encodeURIComponent(t.name)}`}>{t.name}</a>)}
              </p>
            )}
            <p className="detail-stats">
              <StarRating value={title.avg_rating} />
              <span>{title.rating_count} đánh giá</span>
              <span>{title.views.toLocaleString('vi-VN')} lượt xem</span>
              <span>{comments.length} bình luận</span>
            </p>
            {user !== undefined && (
              <div className="my-rating">
                <span>Đánh giá của bạn</span>
                <StarRating value={title.my_rating ?? 0} label="Đánh giá của bạn"
                  onChange={user ? rate : () => { location.hash = '#/login'; }} />
                {!user && <a href="#/login">Đăng nhập để đánh giá</a>}
              </div>
            )}
            <div className="detail-actions">
              {first && <a className="btn btn-primary" href={`#/read/${first.id}`}>Đọc từ đầu</a>}
              {user ? (
                <select className="sort" aria-label="Thư viện" value={title.my?.status ?? ''} onChange={(e) => setStatus(e.target.value)}>
                  <option value="">{title.my ? 'Xoá khỏi thư viện' : 'Thêm vào thư viện'}</option>
                  {Object.entries(STATUS_LABEL).map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                </select>
              ) : user === null && <a className="btn btn-ghost" href="#/login">Thêm vào thư viện</a>}
              <button className="btn btn-ghost" onClick={share}>Chia sẻ</button>
              {copied && <span className="muted" role="status">Đã sao chép liên kết</span>}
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

      {title.similar.length > 0 && (
        <section className="similar">
          <h2 className="section-title">Truyện tương tự</h2>
          <div className="row-scroll">{title.similar.map((t) => <TitleCard key={t.id} title={t} />)}</div>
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
            <div className="chapter-tools">
              <input type="search" className="sort" placeholder="Tìm chương (số hoặc tên)..." aria-label="Tìm chương" value={q} onChange={(e) => setQ(e.target.value)} />
              <button className="btn btn-ghost btn-sm" onClick={() => setNewestFirst(!newestFirst)}>
                {newestFirst ? 'Cũ nhất trước' : 'Mới nhất trước'}
              </button>
            </div>
            {listed.length === 0 && <p className="muted">Không tìm thấy chương</p>}
            <ul className="chapter-list">
              {listed.map((c) => (
                <li key={c.id}>
                  <a href={`#/read/${c.id}`} className={read.has(c.id) ? 'read' : undefined}>
                    <b>Chương {c.number}</b>
                    <span>{chapterName(c)}</span>
                    {languages.length > 1 && <span className="lang">{c.language.toUpperCase()}</span>}
                    <time className="ch-time" dateTime={c.created_at}>{timeAgo(c.created_at)}</time>
                    {read.has(c.id) && <span className="sr-only">(đã đọc)</span>}
                  </a>
                </li>
              ))}
            </ul>
          </>
        ) : <p className="muted">Chưa có chương</p>
      ) : (
        <CommentSection path={commentsPath} user={user} comments={comments} onPosted={onPosted} rating={title.my_rating ?? 5} />
      )}
    </article>
  );
}
