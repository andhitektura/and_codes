// ANDi's index of the regulations (the hub's assistant, and_hub functions/_andi_sources.js reads it):
//   dist/data/andi/acts.json   every act (code, title, status, master, chapter headings), the guides, and which acts
//                              hold which word (stems, see stem() — the hub cuts words the same way)
//   dist/data/andi/a/<код>.json  the act's членови as plain text: [label, file name, status, chapter, text]
// Plain text, so the hub reads it without parsing HTML (Cloudflare Workers count CPU time).
import fs from 'node:fs';
import path from 'node:path';

// Keep in step with stems() in and_hub functions/_andi_sources.js.
export const stem = (w) => (w.length > 6 ? w.slice(0, w.length - 3) : w.length > 4 ? w.slice(0, w.length - 1) : w);
const words = (t) => String(t || '').toLowerCase().split(/[^\p{L}\p{N}-]+/u).filter((w) => w.length >= 4);
export function plain(html) {
  return String(html || '')
    .replace(/<sup class="footnote-ref">[\s\S]*?<\/sup>/g, '')
    .replace(/<h\d[^>]*>[\s\S]*?<\/h\d>/, '') // the член's own heading: the label says it
    .replace(/<(br|\/p|\/li|\/h\d|\/tr|\/blockquote)\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function writeAndiIndex({ DIST, acts, notes, bundles }) {
  const dir = path.join(DIST, 'data', 'andi');
  fs.mkdirSync(path.join(dir, 'a'), { recursive: true });
  const post = new Map(); // stem → Set of act positions
  const out = acts.map((a, ai) => {
    const sec = bundles.get(`m:${a.master}`)?.items[a.master]?.sec || [];
    const rows = [];
    const heads = [];
    let chapter = '';
    for (const s of sec) {
      if (s.k === 'heading') { chapter = s.l; heads.push(s.l); continue; }
      if (s.k !== 'member' || s.x == null) continue;
      const n = notes[s.x];
      const text = plain(s.h);
      rows.push([s.l, n.base, n.fm['статус'] ? String(n.fm['статус']) : '', chapter, text]);
      for (const w of words(text + ' ' + chapter)) {
        const k = stem(w);
        if (!post.has(k)) post.set(k, new Set());
        post.get(k).add(ai);
      }
    }
    for (const w of words(a.name)) { const k = stem(w); if (!post.has(k)) post.set(k, new Set()); post.get(k).add(ai); }
    fs.writeFileSync(path.join(dir, 'a', `${a.code}.json`), JSON.stringify(rows));
    return { c: a.code, t: a.name, s: a.status, b: notes[a.master].base, n: rows.length, h: heads.join(' | ').slice(0, 1200) };
  });
  // words in more than half the acts say nothing about where to look
  const wordsIdx = {};
  for (const [k, set] of post) if (set.size <= acts.length / 2) wordsIdx[k] = [...set];
  const guides = notes.filter((n) => n.kind === 'note' && /Водич|Guide/i.test(n.base)).map((n) => [n.label, n.base]);
  fs.writeFileSync(path.join(dir, 'acts.json'), JSON.stringify({ built: new Date().toISOString(), acts: out, guides, words: wordsIdx }));
  return out.length;
}
