import { useState } from 'react';

// Turns an agent's markdown-style text into cards, lists and script blocks.

const text = { color: '#e2e8f0', fontSize: '0.9rem', lineHeight: 1.65 };

const inline = value => value.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`)/g).map((part, i) => {
  if (/^\*\*.+\*\*$/.test(part)) return <strong key={i} style={{ color: '#fff' }}>{part.slice(2, -2)}</strong>;
  if (/^\*[^*]+\*$/.test(part)) return <em key={i}>{part.slice(1, -1)}</em>;
  if (/^`.+`$/.test(part)) return <code key={i}>{part.slice(1, -1)}</code>;
  return part;
});

function titleOf(line) {
  const t = line.trim();
  const found = t.match(/^#{1,6}\s+(.*)$/) || t.match(/^\*\*([^*]+)\*\*:?$/) || t.match(/^\[(?!VISUAL|NEEDS|\d)([^\]]+)\]:?$/i);
  return found ? found[1].replace(/\*\*/g, '').replace(/:$/, '') : null;
}

function toSections(source) {
  const sections = [{ title: null, lines: [] }];
  for (const line of source.split('\n')) {
    const marker = /RUNWAY\s*[—–-]|ACTUAL SCRIPT/i.test(line);
    const title = marker ? null : titleOf(line);
    if (title) sections.push({ title, lines: [] });
    else sections[sections.length - 1].lines.push(line);
  }
  return sections.filter(s => s.title || s.lines.some(l => l.trim()));
}

function Table({ rows }) {
  const cells = rows.filter(r => !/^[\s|:-]+$/.test(r)).map(r => r.trim().replace(/^\||\|$/g, '').split('|'));
  return (
    <div style={{ overflowX: 'auto', margin: '0.5rem 0' }}>
      <table style={{ ...text, borderCollapse: 'collapse', width: '100%', fontSize: '0.83rem' }}>
        <tbody>
          {cells.map((row, r) => (
            <tr key={r} style={{ background: r === 0 ? 'rgba(139,92,246,0.15)' : 'transparent' }}>
              {row.map((cell, c) => <td key={c} style={{ border: '1px solid var(--panel-border)', padding: '0.45rem 0.6rem', verticalAlign: 'top', fontWeight: r === 0 ? 600 : 400 }}>{inline(cell.trim())}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Lines({ lines }) {
  const out = [];
  let mode = null; // 'runway' (not recorded) or 'spoken'
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.trim();
    if (!line || /^(-{3,}|\*{3,}|_{3,})$/.test(line)) continue;

    if (line.startsWith('|')) {
      const rows = [line];
      while (lines[i + 1]?.trim().startsWith('|')) rows.push(lines[++i].trim());
      out.push(<Table key={i} rows={rows} />);
      continue;
    }

    if (/RUNWAY\s*[—–-]|ACTUAL SCRIPT/i.test(line)) {
      mode = /ACTUAL SCRIPT/i.test(line) ? 'spoken' : 'runway';
      out.push(
        <div key={i} style={{ marginTop: '0.9rem', fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.5px', color: mode === 'spoken' ? '#4ade80' : '#94a3b8' }}>
          {mode === 'spoken' ? '🎤 SAY THIS ON CAMERA' : '🎬 RUNWAY — WARM-UP, NOT IN THE VIDEO'}
        </div>,
      );
      continue;
    }

    if (/\[VISUAL/i.test(line)) {
      if (mode === 'runway') mode = null;
      out.push(
        <div key={i} style={{ ...text, margin: '0.4rem 0', padding: '0.45rem 0.7rem', borderRadius: '8px', background: 'rgba(56,189,248,0.08)', color: '#bae6fd', fontSize: '0.83rem' }}>
          🎥 {inline(line.replace(/^[-*•]\s+/, '').replace(/\[VISUAL:?\s*([^\]]*)\]/i, '$1'))}
        </div>,
      );
      continue;
    }

    if (mode) {
      const spoken = mode === 'spoken';
      out.push(
        <div key={i} style={{ ...text, margin: '0.35rem 0', padding: spoken ? '0.55rem 0.9rem' : '0.45rem 0.9rem', borderLeft: `3px ${spoken ? 'solid #22c55e' : 'dashed #475569'}`, background: spoken ? 'rgba(34,197,94,0.07)' : 'transparent', color: spoken ? '#fff' : '#94a3b8', fontSize: spoken ? '1rem' : '0.85rem', fontStyle: spoken ? 'normal' : 'italic' }}>
          {inline(spoken ? line : line.replace(/^\*+|\*+$/g, ''))}
        </div>,
      );
      continue;
    }

    const item = raw.match(/^(\s*)([-*•]|\d+[.)])\s+(.*)$/);
    if (item) {
      const [, indent, mark, body] = item;
      out.push(
        <div key={i} style={{ ...text, display: 'flex', gap: '0.55rem', margin: '0.25rem 0', paddingLeft: `${Math.min(indent.length, 8) * 0.35}rem` }}>
          <span style={{ color: '#a78bfa', minWidth: '0.9rem' }}>{/\d/.test(mark) ? mark : '•'}</span>
          <span>{inline(body)}</span>
        </div>,
      );
      continue;
    }

    out.push(<p key={i} style={{ ...text, margin: '0.4rem 0' }}>{inline(line)}</p>);
  }
  return out;
}

export default function AgentOutput({ output }) {
  const [raw, setRaw] = useState(false);

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '0.4rem' }}>
        <button type="button" onClick={() => setRaw(!raw)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.75rem' }}>
          {raw ? 'Show formatted' : 'Show plain text'}
        </button>
      </div>
      {raw ? (
        <div style={{ ...text, whiteSpace: 'pre-wrap', fontFamily: 'monospace', fontSize: '0.83rem', background: 'rgba(0,0,0,0.4)', borderRadius: '8px', padding: '1.25rem', overflowWrap: 'anywhere' }}>{output}</div>
      ) : toSections(output).map((section, i) => (
        <section key={i} style={{ marginBottom: '0.75rem', padding: '0.9rem 1.15rem', borderRadius: '10px', background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(139,92,246,0.22)', overflowWrap: 'anywhere' }}>
          {section.title && <h4 style={{ margin: '0 0 0.4rem 0', fontSize: '0.95rem', color: '#c4b5fd' }}>{section.title}</h4>}
          <Lines lines={section.lines} />
        </section>
      ))}
    </div>
  );
}
