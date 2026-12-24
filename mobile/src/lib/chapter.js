// Comic chapter content = one page per line: "hq_url" or "hq_url | saver_url". The app always shows hq.
export const chapterPages = (content) => content.split(/\r?\n/).map((s) => s.split('|')[0].trim()).filter(Boolean);

// Book chapter content = paragraphs separated by blank lines.
export const paragraphs = (content) => content.split(/\r?\n\s*\r?\n/).map((s) => s.trim()).filter(Boolean);
