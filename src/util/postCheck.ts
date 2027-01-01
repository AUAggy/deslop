type ProtectedKind = 'frontmatter' | 'code fence' | 'inline code';

interface ProtectedRegion {
  kind: ProtectedKind;
  text: string;
}

interface Range {
  start: number;
  end: number;
}

const FRONTMATTER_RE = /^(---|\+\+\+)\r?\n[\s\S]*?\r?\n\1(?:\r?\n|$)/;
const INLINE_CODE_RE = /`[^`\r\n]+`/g;

export function verifyProtectedRegions(
  original: string,
  rewritten: string
): string[] {
  const originalRegions = collectProtectedRegions(original);
  if (originalRegions.length === 0) {
    return [];
  }

  const issues: string[] = [];
  const regionCounts = new Map<string, { kind: ProtectedKind; count: number }>();

  for (const region of originalRegions) {
    const key = `${region.kind}\0${region.text}`;
    const existing = regionCounts.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      regionCounts.set(key, { kind: region.kind, count: 1 });
    }
  }

  for (const [key, { kind, count }] of regionCounts.entries()) {
    const text = key.slice(key.indexOf('\0') + 1);
    const rewrittenCount = countOccurrences(rewritten, text);
    if (rewrittenCount < count) {
      issues.push(`${kind} changed or missing: ${excerpt(text)}`);
    }
  }

  return issues;
}

/** Names the affected content for a local message. Never log it. */
function excerpt(text: string): string {
  const points = Array.from(text.trim().replace(/\s+/g, ' '));
  return points.length > 60 ? `${points.slice(0, 60).join('')}…` : points.join('');
}

/**
 * Models often reply with LF and drop or add line breaks at the end. Both belong
 * to the user's document and selection, not to the edit.
 */
export function matchLineEndings(source: string, text: string): string {
  if (!text) { return text; }
  const body = text.slice(0, trailingBreaks(text)) + source.slice(trailingBreaks(source));
  const crlf = source.includes('\r\n');
  const lf = /(?<!\r)\n/.test(source);
  if (crlf === lf) { return body; }
  return body.replace(/\r?\n/g, crlf ? '\r\n' : '\n');
}

/** Offset where the line breaks at the end of the text begin. */
function trailingBreaks(text: string): number {
  let end = text.length;
  while (end > 0 && (text[end - 1] === '\n' || text[end - 1] === '\r')) { end--; }
  return end;
}

/** Source URLs absent from the rewrite. Advisory: removing a link can be a valid edit. */
export function missingUrls(original: string, rewritten: string): string[] {
  const kept = collectUrls(rewritten);
  return [...collectUrls(original)].filter(url => !kept.has(url));
}

function collectUrls(text: string): Set<string> {
  return new Set(Array.from(text.matchAll(/https?:\/\/[^\s<>"'`\]]+/g), ([match]) => {
    // Stop at the parenthesis that closes a Markdown link, not one inside the URL.
    let depth = 0;
    let end = 0;
    for (; end < match.length; end++) {
      if (match[end] === '(') { depth++; }
      if (match[end] === ')' && --depth < 0) { break; }
    }
    while (end > 0 && '.,;:!?*_'.includes(match[end - 1])) { end--; }
    return match.slice(0, end);
  }));
}

export function collectProtectedRegions(text: string): ProtectedRegion[] {
  return collectProtectedRanges(text).map(({ kind, start, end }) => ({
    kind,
    text: text.slice(start, end),
  }));
}

/** Backtick and tilde fences at any indentation. An unclosed fence runs to the end. */
function findCodeFenceRanges(text: string): Range[] {
  const ranges: Range[] = [];
  let open: { start: number; marker: string } | undefined;

  for (const line of text.matchAll(/^([ \t]*)(`{3,}|~{3,})(.*)(?:\r?\n|$)/gm)) {
    const [whole, indent, marker, rest] = line;
    if (!open) {
      // A backtick in the info string means inline code, not a fence.
      if (marker[0] === '~' || !rest.includes('`')) { open = { start: line.index + indent.length, marker }; }
    } else if (marker[0] === open.marker[0] && marker.length >= open.marker.length && !rest.trim()) {
      ranges.push({ start: open.start, end: line.index + whole.length });
      open = undefined;
    }
  }
  if (open) { ranges.push({ start: open.start, end: text.length }); }

  return ranges;
}

function maskRanges(text: string, ranges: Range[]): string {
  if (ranges.length === 0) {
    return text;
  }

  const chars = text.split('');
  for (const range of ranges) {
    for (let i = range.start; i < range.end; i++) {
      chars[i] = ' ';
    }
  }
  return chars.join('');
}

// ---------------------------------------------------------------------------
// Output integrity guard (v0.1.7): invisible characters and confusable
// punctuation. Layer A only -- deterministic and verifiable. DeSlop makes no
// claims about statistical watermarks: every guarantee this project makes has
// a deterministic check behind it, or it is not made.
// ---------------------------------------------------------------------------

// Zero-width characters, bidi controls, soft hyphen: deleted outright.
const INVISIBLE_DELETE = new Set<number>([
  0x200b, 0x2060, 0xfeff, // zero-width
  0x202a, 0x202b, 0x202c, 0x202d, 0x202e, // bidi embedding/override
  0x2066, 0x2067, 0x2068, 0x2069, // bidi isolates
  0x00ad, // soft hyphen
]);

// Joiners are required in emoji sequences and in scripts such as Arabic and
// Devanagari. Anywhere else they are invisible noise and are deleted.
const JOINERS = new Set<number>([0x200c, 0x200d]);
const EMOJI_BEFORE = /^[\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F]$/u;
const EMOJI_AFTER = /^\p{Extended_Pictographic}$/u;
const JOINING_LETTER = /^(?![\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}])[\p{L}\p{M}]$/u;

function isMeaningfulJoiner(cp: number, before: string, after: string): boolean {
  return JOINING_LETTER.test(before) || (cp === 0x200d && EMOJI_BEFORE.test(before) && EMOJI_AFTER.test(after));
}

// Exotic spaces: replaced with a normal space, never deleted (deleting fuses words).
const SPACE_REPLACE = new Set<number>([
  0x00a0, 0x1680,
  0x2000, 0x2001, 0x2002, 0x2003, 0x2004, 0x2005, 0x2006, 0x2007,
  0x2008, 0x2009, 0x200a,
  0x202f, 0x205f, // U+3000 is standard spacing in Chinese and Japanese
]);

// Line/paragraph separators: replaced with a newline.
const NEWLINE_REPLACE = new Set<number>([0x2028, 0x2029]);

// Confusable punctuation -> ASCII. Deliberately closed list; curly quotes
// (U+2018/2019/201C/201D) and em/en dashes are legitimate typography and are
// never touched. Nor are the minus sign and primes, which carry meaning.
const CONFUSABLES = new Map<number, string>([
  [0x02bc, "'"], [0x02b9, "'"], [0x055a, "'"], [0xff07, "'"],
  [0xff02, '"'],
  [0x2010, '-'], [0x2011, '-'], [0x2043, '-'], [0xff0d, '-'],
]);

function isTagCharacter(cp: number): boolean {
  return cp >= 0xe0001 && cp <= 0xe007f;
}

export function collectProtectedRanges(text: string): (Range & { kind: ProtectedKind })[] {
  const ranges: (Range & { kind: ProtectedKind })[] = [];

  const frontmatter = FRONTMATTER_RE.exec(text);
  if (frontmatter?.[0]) {
    ranges.push({ kind: 'frontmatter', start: 0, end: frontmatter[0].length });
  }

  for (const range of findCodeFenceRanges(text)) {
    ranges.push({ kind: 'code fence', ...range });
  }

  const inlineSearchText = maskRanges(text, ranges);
  let inlineMatch: RegExpExecArray | null;
  INLINE_CODE_RE.lastIndex = 0;
  while ((inlineMatch = INLINE_CODE_RE.exec(inlineSearchText)) !== null) {
    ranges.push({ kind: 'inline code', start: inlineMatch.index, end: inlineMatch.index + inlineMatch[0].length });
  }

  return ranges;
}

export function stripInvisible(rewritten: string): {
  text: string;
  invisibleCount: number;
  confusableCount: number;
} {
  const protectedRanges = collectProtectedRanges(rewritten).sort((a, b) => a.start - b.start);

  let out = '';
  let invisibleCount = 0;
  let confusableCount = 0;
  let index = 0; // UTF-16 code-unit index, matching Range offsets
  let rangeIdx = 0;

  // Codepoint-aware walk: tag characters live above the BMP, so a charCode
  // loop would split them into lone surrogates.
  let previous = '';
  for (const ch of rewritten) {
    const before = previous;
    previous = ch;
    while (rangeIdx < protectedRanges.length && index >= protectedRanges[rangeIdx].end) {
      rangeIdx += 1;
    }
    const inProtected =
      rangeIdx < protectedRanges.length &&
      index >= protectedRanges[rangeIdx].start &&
      index < protectedRanges[rangeIdx].end;
    index += ch.length;

    if (inProtected) {
      out += ch;
      continue;
    }

    const cp = ch.codePointAt(0)!;
    const strayJoiner = JOINERS.has(cp) &&
      !isMeaningfulJoiner(cp, before, String.fromCodePoint(rewritten.codePointAt(index) ?? 0));
    if (INVISIBLE_DELETE.has(cp) || isTagCharacter(cp) || strayJoiner) {
      invisibleCount += 1;
      continue;
    }
    if (SPACE_REPLACE.has(cp)) {
      invisibleCount += 1;
      out += ' ';
      continue;
    }
    if (NEWLINE_REPLACE.has(cp)) {
      invisibleCount += 1;
      out += '\n';
      continue;
    }
    const ascii = CONFUSABLES.get(cp);
    if (ascii !== undefined) {
      confusableCount += 1;
      out += ascii;
      continue;
    }
    out += ch;
  }

  return { text: out, invisibleCount, confusableCount };
}

function countOccurrences(haystack: string, needle: string): number {
  if (needle.length === 0) {
    return 0;
  }

  let count = 0;
  let index = 0;
  while ((index = haystack.indexOf(needle, index)) !== -1) {
    count += 1;
    index += needle.length;
  }
  return count;
}
