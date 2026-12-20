// Comic chapter content = one image URL per line.
export const chapterPages = (content) => content.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);

// Book chapter content = paragraphs separated by blank lines.
export const paragraphs = (content) => content.split(/\r?\n\s*\r?\n/).map((s) => s.trim()).filter(Boolean);
