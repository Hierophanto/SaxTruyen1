// Comic chapter content = one page per line: "hq_url", or "hq_url | saver_url" (small copy for data-saver mode).
export const chapterPages = (content) =>
  content
    .split(/\r?\n/)
    .map((line) => {
      const bar = line.indexOf('|');
      const hq = (bar < 0 ? line : line.slice(0, bar)).trim();
      const saver = bar < 0 ? '' : line.slice(bar + 1).trim();
      return { hq, saver: saver || hq };
    })
    .filter((page) => page.hq);

// Book chapter content = paragraphs separated by blank lines.
export const paragraphs = (content) => content.split(/\r?\n\s*\r?\n/).map((s) => s.trim()).filter(Boolean);

// A name that only repeats the number ("Chương 5", the default) adds nothing beside "Chương 5".
export const chapterName = (c) => (c.name === `Chương ${c.number}` ? '' : c.name);
export const chapterTitle = (c) => `Chương ${c.number}${chapterName(c) ? `: ${chapterName(c)}` : ''}`;
