import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { chapterPages, paragraphs, chapterTitle } from '../lib/chapter.js';
import { markRead } from '../lib/reads.js';
import { readerPrefs, turnPage } from '../lib/prefs.js';
import NotFound from './NotFound.jsx';
import CommentSection from '../components/CommentSection.jsx';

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

// Reading settings, remembered in the browser.
const SIZES = [15, 17, 19, 21, 23];
const ZOOMS = [60, 80, 100, 120, 150]; // % of the 800px page width
function loadPrefs() {
  try { return readerPrefs(JSON.parse(localStorage.getItem('readerPrefs'))); } catch { return readerPrefs(null); }
}

const toggleFullscreen = () =>
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {});

function FullscreenButton() {
  const [on, setOn] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const sync = () => setOn(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);
  // iPhone Safari has no fullscreen API for pages: no button there.
  if (!document.fullscreenEnabled) return null;
  return <button className="btn btn-ghost btn-sm" onClick={toggleFullscreen}>{on ? 'Thoát toàn màn hình' : 'Toàn màn hình'}</button>;
}

// Thin reading-progress bar; for comics also a "Trang x / n" pill that jumps to a page.
// One-page mode (single): the page shown is state, not the scroll position.
function Progress({ pages, single, current, setCurrent }) {
  const [pct, setPct] = useState(0);
  const [page, setPage] = useState(1);
  useEffect(() => {
    let frame = 0;
    function update() {
      frame = 0;
      const max = document.documentElement.scrollHeight - innerHeight;
      setPct(max > 0 ? Math.min(1, scrollY / max) : 1);
      let n = 1;
      document.querySelectorAll('.strip img').forEach((img, i) => { if (img.getBoundingClientRect().top < innerHeight / 2) n = i + 1; });
      setPage(n);
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    document.addEventListener('load', onScroll, true); // pages loading make the chapter longer
    return () => {
      removeEventListener('scroll', onScroll);
      removeEventListener('resize', onScroll);
      document.removeEventListener('load', onScroll, true);
      cancelAnimationFrame(frame);
    };
  }, [pages]);
  const jump = (n) => (single ? setCurrent(n - 1) : document.querySelectorAll('.strip img')[n - 1]?.scrollIntoView());
  const shownPage = single ? current + 1 : page;
  return (
    <>
      <div className="reader-progress" aria-hidden="true"><div style={{ width: `${(single ? shownPage / pages : pct) * 100}%` }} /></div>
      {pages > 0 && (
        <label className="page-pill">
          Trang{' '}
          <select aria-label="Trang" value={shownPage} onChange={(e) => jump(Number(e.target.value))}>
            {Array.from({ length: pages }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
          </select>{' '}
          / {pages}
        </label>
      )}
    </>
  );
}

function BookSettings({ prefs, setPrefs }) {
  const i = SIZES.indexOf(prefs.size);
  return (
    <div className="reader-settings" aria-label="Cài đặt đọc">
      <button className="btn btn-ghost btn-sm" disabled={i <= 0} onClick={() => setPrefs({ ...prefs, size: SIZES[i - 1] })} aria-label="Chữ nhỏ hơn">A−</button>
      <button className="btn btn-ghost btn-sm" disabled={i === SIZES.length - 1} onClick={() => setPrefs({ ...prefs, size: SIZES[i + 1] })} aria-label="Chữ lớn hơn">A+</button>
      {/* The label names the action, so no aria-pressed (it would contradict the label). */}
      <button className="btn btn-ghost btn-sm" onClick={() => setPrefs({ ...prefs, paper: !prefs.paper })}>
        {prefs.paper ? 'Bỏ nền giấy' : 'Nền giấy'}
      </button>
      <FullscreenButton />
    </div>
  );
}

function ComicSettings({ prefs, setPrefs }) {
  const z = Math.max(0, ZOOMS.indexOf(prefs.zoom));
  const set = (patch) => setPrefs({ ...prefs, ...patch });
  return (
    <div className="reader-bar">
      <select className="sort" aria-label="Chế độ đọc" value={prefs.mode} onChange={(e) => set({ mode: e.target.value })}>
        <option value="strip">Cuộn dọc</option>
        <option value="page">Từng trang</option>
      </select>
      <details className="reader-panel">
        <summary>Cài đặt đọc</summary>
        {/* The labels name the action, so no aria-pressed (it would contradict the label). */}
        <div className="reader-settings" aria-label="Cài đặt đọc">
          <button className="btn btn-ghost btn-sm" onClick={() => set({ saver: !prefs.saver })}>
            {prefs.saver ? 'Chất lượng cao' : 'Tiết kiệm dữ liệu'}
          </button>
          <span className="zoom">
            <button className="btn btn-ghost btn-sm" aria-label="Thu nhỏ" disabled={prefs.fit || z === 0} onClick={() => set({ zoom: ZOOMS[z - 1] })}>−</button>
            <span>{prefs.fit ? 'Vừa khung' : `${ZOOMS[z]}%`}</span>
            <button className="btn btn-ghost btn-sm" aria-label="Phóng to" disabled={prefs.fit || z === ZOOMS.length - 1} onClick={() => set({ zoom: ZOOMS[z + 1] })}>+</button>
          </span>
          <select className="sort" aria-label="Khung trang" value={prefs.fit} onChange={(e) => set({ fit: e.target.value })}>
            <option value="">Theo % thu phóng</option>
            <option value="width">Vừa chiều rộng</option>
            <option value="height">Vừa chiều cao</option>
          </select>
          <button className="btn btn-ghost btn-sm" onClick={() => set({ grey: !prefs.grey })}>{prefs.grey ? 'Màu' : 'Đen trắng'}</button>
          <label className="dim">
            Làm tối
            <input type="range" min="0" max="60" step="10" value={prefs.dim} aria-label="Làm tối" onChange={(e) => set({ dim: Number(e.target.value) })} />
          </label>
        </div>
      </details>
      <FullscreenButton />
    </div>
  );
}

export default function Reader({ id, user }) {
  const [chapter, setChapter] = useState(null);
  const [error, setError] = useState(null);
  const [attempt, setAttempt] = useState(0); // bumped by "Thử lại"
  const [comments, setComments] = useState([]);
  const commentsPath = `/api/chapters/${id}/comments`;
  const loadComments = () => api(commentsPath).then(setComments).catch(() => {});
  const [prefs, setPrefsState] = useState(loadPrefs);
  const [page, setPage] = useState(0); // one-page mode: index of the page shown
  const pages = chapter?.type === 'comic' ? chapterPages(chapter.content) : [];
  const single = prefs.mode === 'page' && pages.length > 0;

  // One-page mode: a step past the first / last page opens the previous / next chapter.
  function turn(step) {
    const to = turnPage(page, pages.length, step);
    if (typeof to === 'number') {
      setPage(to);
      const strip = document.querySelector('.strip');
      if (strip?.getBoundingClientRect().top < 0) strip.scrollIntoView(); // scrolled down a tall page: back to its top
    } else {
      const target = to === 'next' ? chapter.next_id : chapter.prev_id;
      if (target) go(target);
    }
  }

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
  }, [id, attempt]);
  useEffect(() => {
    setComments([]);
    loadComments();
  }, [id]);

  // Mark as read once we know who is reading: the account (database) or the browser (guest).
  useEffect(() => {
    if (!chapter || user === undefined) return;
    if (user) api(`/api/chapters/${chapter.id}/read`, { method: 'POST' }).catch(() => {});
    else markRead(chapter.id);
  }, [chapter, user]);

  // ← / → for previous / next chapter, or page in one-page mode (not while typing, not with modifier keys).
  useEffect(() => {
    if (!chapter) return;
    function onKey(e) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.target.closest?.('input, textarea, select')) return;
      if (e.key.toLowerCase() === 'f') return toggleFullscreen(); // Caps Lock gives 'F'
      if (single && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return turn(e.key === 'ArrowLeft' ? -1 : 1);
      const target = e.key === 'ArrowLeft' ? chapter.prev_id : e.key === 'ArrowRight' ? chapter.next_id : null;
      if (target) location.hash = `#/read/${target}`;
    }
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [chapter, single, page]);

  if (error?.status === 404) return <NotFound />;
  if (error) {
    return (
      <p className="error">
        {error.message} <button className="btn btn-ghost btn-sm" onClick={() => setAttempt(attempt + 1)}>Thử lại</button>
      </p>
    );
  }
  if (!chapter) return <p className="muted">Đang tải...</p>;
  const src = (p) => (prefs.saver ? p.saver : p.hq);

  return (
    <article className="reader">
      <ChapterNav chapter={chapter} />
      {chapter.type === 'comic' ? (
        <>
          <ComicSettings prefs={prefs} setPrefs={setPrefs} />
          <div
            className={`strip${prefs.fit ? ` fit-${prefs.fit}` : ''}${single ? ' single' : ''}`}
            style={{ '--page-w': `${8 * prefs.zoom}px`, '--page-filter': `grayscale(${prefs.grey ? 1 : 0}) brightness(${1 - prefs.dim / 100})` }}
          >
            {single ? (
              <>
                {/* Left half of the page goes back, right half forward. */}
                <img key={page} src={src(pages[page])} alt={`Trang ${page + 1}`}
                  onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); turn(e.clientX < r.left + r.width / 2 ? -1 : 1); }} />
                {pages[page + 1] && <img hidden src={src(pages[page + 1])} alt="" />}{/* loads the next page early */}
              </>
            ) : pages.map((p, i) => <img key={i} src={src(p)} alt={`Trang ${i + 1}`} loading="lazy" />)}
          </div>
        </>
      ) : (
        <div className={`prose${prefs.paper ? ' paper' : ''}`} style={{ fontSize: prefs.size }}>
          <BookSettings prefs={prefs} setPrefs={setPrefs} />
          <h1>{chapterTitle(chapter)}</h1>
          {paragraphs(chapter.content).map((p, i) => <p key={i}>{p}</p>)}
        </div>
      )}
      <div className="reader-end">
        <ChapterNav chapter={chapter} />
      </div>
      <section className="chapter-comments">
        <h2 className="section-title">Bình luận chương ({comments.length})</h2>
        <CommentSection path={commentsPath} user={user} comments={comments} onPosted={loadComments} />
      </section>
      <Progress pages={pages.length} single={single} current={page} setCurrent={setPage} />
    </article>
  );
}
