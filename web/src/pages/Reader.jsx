import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { chapterPages, paragraphs } from '../lib/chapter.js';
import NotFound from './NotFound.jsx';

function ChapterNav({ chapter }) {
  return (
    <nav className="reader-nav" aria-label="Điều hướng chương">
      {chapter.prev_id ? <a className="btn btn-ghost btn-sm" href={`#/read/${chapter.prev_id}`}>‹ Chương trước</a> : <span />}
      <a className="reader-title" href={`#/title/${chapter.title_id}`}>{chapter.title_name} — {chapter.name}</a>
      {chapter.next_id ? <a className="btn btn-primary btn-sm" href={`#/read/${chapter.next_id}`}>Chương sau ›</a> : <span />}
    </nav>
  );
}

export default function Reader({ id }) {
  const [chapter, setChapter] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    setChapter(null);
    setError(null);
    api(`/api/chapters/${id}`).then(setChapter).catch(setError);
  }, [id]);

  if (error?.status === 404) return <NotFound />;
  if (error) return <p className="error">{error.message}</p>;
  if (!chapter) return <p className="muted">Đang tải...</p>;

  return (
    <article className="reader">
      <ChapterNav chapter={chapter} />
      {chapter.type === 'comic' ? (
        <div className="strip">
          {chapterPages(chapter.content).map((src, i) => (
            <img key={i} src={src} alt={`Trang ${i + 1}`} loading="lazy" />
          ))}
        </div>
      ) : (
        <div className="prose">
          <h1>Chương {chapter.number}: {chapter.name}</h1>
          {paragraphs(chapter.content).map((p, i) => <p key={i}>{p}</p>)}
        </div>
      )}
      <div className="reader-end">
        <ChapterNav chapter={chapter} />
      </div>
    </article>
  );
}
