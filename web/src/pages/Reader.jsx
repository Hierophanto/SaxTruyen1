import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { chapterPages, paragraphs } from '../lib/chapter.js';
import { markRead } from '../lib/reads.js';
import NotFound from './NotFound.jsx';

const LANG_LABEL = { vi: 'Tiếng Việt', en: 'English' };
const go = (id) => { location.hash = `#/read/${id}`; };

function ChapterNav({ chapter }) {
  return (
    <nav className="reader-nav" aria-label="Điều hướng chương">
      {chapter.prev_id
        ? <a className="btn btn-ghost btn-sm" href={`#/read/${chapter.prev_id}`} aria-label="Chương trước">‹ Trước</a>
        : <span />}
      <div className="reader-center">
        <a className="reader-title" href={`#/title/${chapter.title_id}`}>{chapter.title_name}</a>
        <select className="sort" aria-label="Chọn chương" value={chapter.id} onChange={(e) => go(e.target.value)}>
          {chapter.siblings.map((s) => <option key={s.id} value={s.id}>Chương {s.number}</option>)}
        </select>
        {chapter.translations.length > 0 && (
          <select className="sort" aria-label="Ngôn ngữ" value={chapter.id} onChange={(e) => go(e.target.value)}>
            <option value={chapter.id}>{LANG_LABEL[chapter.language]}</option>
            {chapter.translations.map((t) => <option key={t.id} value={t.id}>{LANG_LABEL[t.language]}</option>)}
          </select>
        )}
      </div>
      {chapter.next_id
        ? <a className="btn btn-primary btn-sm" href={`#/read/${chapter.next_id}`} aria-label="Chương sau">Sau ›</a>
        : <span />}
    </nav>
  );
}

// Book reading settings, remembered in the browser.
const SIZES = [15, 17, 19, 21, 23];
function loadPrefs() {
  const defaults = { size: 19, paper: false, saver: false };
  try { return { ...defaults, ...JSON.parse(localStorage.getItem('readerPrefs')) }; } catch { return defaults; }
}

function BookSettings({ prefs, setPrefs }) {
  const i = SIZES.indexOf(prefs.size);
  return (
    <div className="reader-settings" aria-label="Cài đặt đọc">
      <button className="btn btn-ghost btn-sm" disabled={i <= 0} onClick={() => setPrefs({ ...prefs, size: SIZES[i - 1] })} aria-label="Chữ nhỏ hơn">A−</button>
      <button className="btn btn-ghost btn-sm" disabled={i === SIZES.length - 1} onClick={() => setPrefs({ ...prefs, size: SIZES[i + 1] })} aria-label="Chữ lớn hơn">A+</button>
      {/* The label names the action, so no aria-pressed (it would contradict the label). */}
      <button className="btn btn-ghost btn-sm" onClick={() => setPrefs({ ...prefs, paper: !prefs.paper })}>
        {prefs.paper ? 'Nền tối' : 'Nền giấy'}
      </button>
    </div>
  );
}

function ComicSettings({ prefs, setPrefs }) {
  return (
    <div className="reader-settings" aria-label="Cài đặt đọc">
      <button className="btn btn-ghost btn-sm" onClick={() => setPrefs({ ...prefs, saver: !prefs.saver })}>
        {prefs.saver ? 'Chất lượng cao' : 'Tiết kiệm dữ liệu'}
      </button>
    </div>
  );
}

export default function Reader({ id, user }) {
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
      .then(setChapter)
      .catch(setError);
  }, [id]);

  // Mark as read once we know who is reading: the account (database) or the browser (guest).
  useEffect(() => {
    if (!chapter || user === undefined) return;
    if (user) api(`/api/chapters/${chapter.id}/read`, { method: 'POST' }).catch(() => {});
    else markRead(chapter.id);
  }, [chapter, user]);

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
        <>
          <ComicSettings prefs={prefs} setPrefs={setPrefs} />
          <div className="strip">
            {chapterPages(chapter.content).map((p, i) => (
              <img key={i} src={prefs.saver ? p.saver : p.hq} alt={`Trang ${i + 1}`} loading="lazy" />
            ))}
          </div>
        </>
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
