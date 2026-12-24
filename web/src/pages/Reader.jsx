import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { chapterPages, paragraphs } from '../lib/chapter.js';
import { saveProgress } from '../lib/progress.js';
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

// Book reading settings, remembered in the browser.
const SIZES = [15, 17, 19, 21, 23];
function loadPrefs() {
  try { return { size: 19, paper: false, ...JSON.parse(localStorage.getItem('readerPrefs')) }; } catch { return { size: 19, paper: false }; }
}

function BookSettings({ prefs, setPrefs }) {
  const i = SIZES.indexOf(prefs.size);
  return (
    <div className="reader-settings" aria-label="Cài đặt đọc">
      <button className="btn btn-ghost btn-sm" disabled={i <= 0} onClick={() => setPrefs({ ...prefs, size: SIZES[i - 1] })} aria-label="Chữ nhỏ hơn">A−</button>
      <button className="btn btn-ghost btn-sm" disabled={i === SIZES.length - 1} onClick={() => setPrefs({ ...prefs, size: SIZES[i + 1] })} aria-label="Chữ lớn hơn">A+</button>
      <button className="btn btn-ghost btn-sm" aria-pressed={prefs.paper} onClick={() => setPrefs({ ...prefs, paper: !prefs.paper })}>
        {prefs.paper ? 'Nền tối' : 'Nền giấy'}
      </button>
    </div>
  );
}

export default function Reader({ id }) {
  const [chapter, setChapter] = useState(null);
  const [error, setError] = useState(null);
  const [prefs, setPrefsState] = useState(loadPrefs);

  function setPrefs(next) {
    setPrefsState(next);
    localStorage.setItem('readerPrefs', JSON.stringify(next));
  }

  useEffect(() => {
    setChapter(null);
    setError(null);
    api(`/api/chapters/${id}`)
      .then((ch) => { setChapter(ch); saveProgress(ch); })
      .catch(setError);
  }, [id]);

  // ← / → for previous / next chapter (not while typing, not with modifier keys).
  useEffect(() => {
    if (!chapter) return;
    function onKey(e) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.target.closest?.('input, textarea, select')) return;
      const target = e.key === 'ArrowLeft' ? chapter.prev_id : e.key === 'ArrowRight' ? chapter.next_id : null;
      if (target) location.hash = `#/read/${target}`;
    }
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [chapter]);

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
        <div className={`prose${prefs.paper ? ' paper' : ''}`} style={{ fontSize: prefs.size }}>
          <BookSettings prefs={prefs} setPrefs={setPrefs} />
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
