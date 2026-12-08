'use strict';

/**
 * Viral Script Bank — proven viral reel scripts the digital marketing team adds
 * in the Reel Engine ("📚 Viral Script Bank" page, Google Sheet tab `viralScripts`).
 *
 * Same idea as a Claude Project loaded with a creator's past scripts: before
 * writing, the Reel writer is shown the bank scripts closest to the topic and
 * told to copy their STYLE (hook, rhythm, sentence length, language mix, CTA),
 * never their content. The 2 fixed example scripts in scriptDna.js stay as the
 * base; the bank adds to them.
 *
 * Matching is plain keyword overlap (no embeddings, no extra API cost):
 * title + tags count triple, the script text once, a small boost for views,
 * and scripts the team marked "off" are skipped.
 */

const MAX_REFERENCES = 5;
const MAX_CHARS_PER_SCRIPT = 2500;

const STOPWORDS = new Set(`a an the and or but if then so to of in on at for with from by is are was were be been being
it its this that these those you your yours we our us i me my he she they them their his her hai hain ka ki ke ko se
mein me main aur ya bhi toh to nahi na kya kaise kyun ye yeh wo woh jo hi ho tha thi the do does did not no yes can
will just about into over more most very how what why when where who which than there here have has had get got`.split(/\s+/));

function tokens(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9ऀ-ॿ\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 2 && !STOPWORDS.has(w));
}

function toNumber(v) {
  const n = Number(String(v ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

function isOff(script) {
  return script.active === false || String(script.active).toLowerCase() === 'false';
}

/**
 * Pick up to `limit` bank scripts closest to `queryText`.
 * When nothing matches by keyword, falls back to the most-viewed scripts, so a
 * non-empty bank always gives the writer some style reference.
 */
function pickStyleScripts(bank, queryText, limit = MAX_REFERENCES) {
  const usable = (Array.isArray(bank) ? bank : []).filter(s => s && String(s.script || '').trim() && !isOff(s));
  if (usable.length === 0) return [];

  const query = new Set(tokens(queryText));
  const scored = usable.map(s => {
    const strong = tokens(`${s.title || ''} ${Array.isArray(s.tags) ? s.tags.join(' ') : s.tags || ''}`);
    const body = new Set(tokens(s.script));
    let score = 0;
    for (const w of new Set(strong)) if (query.has(w)) score += 3;
    for (const w of body) if (query.has(w)) score += 1;
    const views = toNumber(s.views);
    const viewBoost = views > 0 ? Math.log10(views) / 10 : 0; // 1M views ≈ +0.6
    return { s, score, rank: score + viewBoost, views };
  });

  scored.sort((a, b) => b.rank - a.rank || b.views - a.views);
  const matched = scored.filter(x => x.score > 0);
  const picked = matched.slice(0, limit);
  if (picked.length < limit) {
    const rest = scored.filter(x => x.score === 0).sort((a, b) => b.views - a.views);
    picked.push(...rest.slice(0, limit - picked.length));
  }
  return picked.map(x => x.s);
}

function formatStyleReferences(scripts) {
  if (!scripts || scripts.length === 0) return '';
  const blocks = scripts.map((s, i) => {
    const meta = [
      s.creator && `by ${s.creator}`,
      toNumber(s.views) > 0 && `${toNumber(s.views).toLocaleString('en-IN')} views`,
    ].filter(Boolean).join(', ');
    const text = String(s.script).trim();
    const clipped = text.length > MAX_CHARS_PER_SCRIPT ? `${text.slice(0, MAX_CHARS_PER_SCRIPT)}\n[…cut]` : text;
    const why = s.whyItWorked ? `\nWhy it worked (team note): ${String(s.whyItWorked).trim()}` : '';
    return `## Reference ${i + 1}: ${s.title || 'Untitled'}${meta ? ` (${meta})` : ''}${why}\n"""\n${clipped}\n"""`;
  });

  return `# VIRAL SCRIPT BANK — STYLE REFERENCES
These are real scripts that went viral, picked because they are closest to this topic. Study them and write the new script in the SAME STYLE:
- how the hook opens (first words, curiosity gap), sentence length and rhythm, how fast it gets to the point;
- the Hindi/English mix and the words real people use; the tone; how the CTA is phrased.
Rules:
- Copy the STYLE, never the content. Do not reuse their lines, stories, numbers, names or claims.
- Every rule above (First Word Rule, MOFU/BOFU scope, structure, Hemingway, language mode, brand rules) still wins over the references.

${blocks.join('\n\n')}`;
}

module.exports = { pickStyleScripts, formatStyleReferences, MAX_REFERENCES };
