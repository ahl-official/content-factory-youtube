import { useMemo, useState } from 'react';

/*
 * 📚 Viral Script Bank (Reel Engine).
 * The digital marketing team saves proven viral reel scripts here (one by one, or
 * many at once). Saved to the Google Sheet tab `viralScripts` by the normal Reel
 * autosave. When the Reel writer writes or revises a script, the server picks
 * the 5 bank scripts closest to the topic and tells the AI to copy their style
 * (see viralScriptBank.js). Scripts switched Off are kept but not used.
 */

// "1.2M", "500K", "12L", "1,20,000" -> number. Empty/unreadable -> ''.
function parseViews(raw) {
  const s = String(raw || '').trim().toLowerCase().replace(/,/g, '');
  if (!s) return '';
  const m = s.match(/^([\d.]+)\s*(k|m|l|lakh|lac|cr|crore)?/);
  if (!m) return '';
  const n = parseFloat(m[1]);
  if (!Number.isFinite(n)) return '';
  const mult = { k: 1e3, m: 1e6, l: 1e5, lakh: 1e5, lac: 1e5, cr: 1e7, crore: 1e7 }[m[2]] || 1;
  return Math.round(n * mult);
}

function formatViews(v) {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return '';
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M views`;
  if (n >= 1e3) return `${Math.round(n / 1e3)}K views`;
  return `${n} views`;
}

const isOff = (s) => s.active === false || String(s.active).toLowerCase() === 'false';
const newId = (i = 0) => `vs-${Date.now()}-${i}`; // text ids: Sheets mangles long numbers
const EMPTY = { title: '', creator: '', views: '', link: '', tags: '', whyItWorked: '', script: '' };

const box = { background: 'rgba(255,255,255,0.03)', border: '1px solid var(--panel-border)', borderRadius: '12px', padding: '1.5rem', marginBottom: '1.5rem' };
const chip = { fontSize: '0.75rem', padding: '0.15rem 0.5rem', borderRadius: '999px' };

export default function ViralScriptBankView({ viralScripts, setViralScripts }) {
  const [mode, setMode] = useState(null); // null | 'add' | 'bulk'
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [bulkCreator, setBulkCreator] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState(null);

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  const bulkPieces = useMemo(
    () => bulkText.split(/^\s*-{3,}\s*$/m).map(p => p.trim()).filter(Boolean),
    [bulkText]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = [...viralScripts].sort((a, b) => (Number(b.views) || 0) - (Number(a.views) || 0));
    if (!q) return list;
    return list.filter(s => [s.title, s.creator, s.tags, s.script].some(v => String(v || '').toLowerCase().includes(q)));
  }, [viralScripts, search]);

  const activeCount = viralScripts.filter(s => !isOff(s)).length;

  const close = () => { setMode(null); setEditingId(null); setForm(EMPTY); };

  const handleSave = () => {
    if (!form.title.trim() || !form.script.trim()) return;
    const fields = {
      title: form.title.trim(),
      creator: form.creator.trim(),
      views: parseViews(form.views),
      link: form.link.trim(),
      tags: form.tags.trim(),
      whyItWorked: form.whyItWorked.trim(),
      script: form.script.trim(),
    };
    if (editingId) {
      setViralScripts(viralScripts.map(s => (s.id === editingId ? { ...s, ...fields } : s)));
    } else {
      setViralScripts([...viralScripts, { id: newId(), ...fields, active: true, addedAt: new Date().toISOString().slice(0, 10) }]);
    }
    close();
  };

  const handleBulkSave = () => {
    if (bulkPieces.length === 0) return;
    const today = new Date().toISOString().slice(0, 10);
    const added = bulkPieces.map((text, i) => {
      const firstLine = text.split('\n').find(l => l.trim()) || 'Untitled';
      const title = firstLine.replace(/^[🎙️\s"'“]+/u, '').trim().slice(0, 70);
      return { id: newId(i), title, creator: bulkCreator.trim(), views: '', link: '', tags: '', whyItWorked: '', script: text, active: true, addedAt: today };
    });
    setViralScripts([...viralScripts, ...added]);
    setBulkText('');
    setMode(null);
  };

  const handleEdit = (s) => {
    setForm({
      title: s.title || '', creator: s.creator || '', views: s.views ? String(s.views) : '', link: s.link || '',
      tags: s.tags || '', whyItWorked: s.whyItWorked || '', script: s.script || '',
    });
    setEditingId(s.id);
    setMode('add');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggle = (s) => setViralScripts(viralScripts.map(x => (x.id === s.id ? { ...x, active: isOff(s) } : x)));

  const handleDelete = (s) => {
    if (viralScripts.length === 1) {
      // The autosave never deletes a whole sheet tab (protection against wiping data),
      // so the very last script can't be removed — switch it off instead.
      if (window.confirm('This is the last script in the bank. It will be switched Off (kept but not used) instead of deleted. OK?')) {
        setViralScripts(viralScripts.map(x => ({ ...x, active: false })));
      }
      return;
    }
    if (window.confirm(`Delete "${s.title}" from the Viral Script Bank?`)) {
      setViralScripts(viralScripts.filter(x => x.id !== s.id));
    }
  };

  return (
    <div className="glass-panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2>📚 Viral Script Bank</h2>
          <p className="subtitle">
            {viralScripts.length} script{viralScripts.length === 1 ? '' : 's'} · {activeCount} in use
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button className={`btn ${mode === 'add' ? '' : 'btn-secondary'}`} onClick={() => (mode === 'add' ? close() : (close(), setMode('add')))}>
            {mode === 'add' ? 'Cancel' : '+ Add Script'}
          </button>
          <button className={`btn ${mode === 'bulk' ? '' : 'btn-secondary'}`} onClick={() => (mode === 'bulk' ? setMode(null) : (close(), setMode('bulk')))}>
            {mode === 'bulk' ? 'Cancel' : '📋 Paste Many'}
          </button>
        </div>
      </div>

      <div style={{ background: 'rgba(56,189,248,0.08)', border: '1px solid rgba(56,189,248,0.3)', borderRadius: '12px', padding: '1.2rem', marginBottom: '1.5rem', fontSize: '0.9rem', color: '#bae6fd', lineHeight: 1.6 }}>
        <strong>How it works:</strong> save scripts of reels that really went viral (ours, Palak's, or other creators'). Every time the Reel writer writes or revises a script, it reads the <strong>5 scripts closest to the topic</strong> and copies their style — hook, rhythm, Hinglish mix, CTA — but never their content.
        Good titles and tags help it find the right ones. Switch a script <strong>Off</strong> to keep it but stop using it.
      </div>

      {mode === 'add' && (
        <div style={box}>
          <h3 style={{ marginBottom: '1rem' }}>{editingId ? 'Edit Script' : 'Add a Viral Script'}</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem', marginBottom: '0.75rem' }}>
            <input className="input-field" placeholder="Title / topic * (e.g. Transplant myth — Alia Bhatt)" value={form.title} onChange={set('title')} />
            <input className="input-field" placeholder="Creator (e.g. Palak)" value={form.creator} onChange={set('creator')} />
            <input className="input-field" placeholder="Views (e.g. 1.2M, 500K, 12L)" value={form.views} onChange={set('views')} />
            <input className="input-field" placeholder="Reel link (optional)" value={form.link} onChange={set('link')} />
          </div>
          <input className="input-field" style={{ marginBottom: '0.75rem' }} placeholder="Tags, comma separated (e.g. transplant, myth, celebrity, toppers, women)" value={form.tags} onChange={set('tags')} />
          <input className="input-field" style={{ marginBottom: '0.75rem' }} placeholder="Why it worked (optional — e.g. controversial first word, real client story)" value={form.whyItWorked} onChange={set('whyItWorked')} />
          <textarea
            className="input-field"
            placeholder="Paste the full script here * (hook first, then body, then CTA — exactly as it was spoken)"
            value={form.script}
            onChange={set('script')}
            style={{ minHeight: '220px', resize: 'vertical', marginBottom: '1rem' }}
          />
          <button className="btn" onClick={handleSave} disabled={!form.title.trim() || !form.script.trim()}>
            {editingId ? 'Save Changes' : 'Save Script'}
          </button>
        </div>
      )}

      {mode === 'bulk' && (
        <div style={box}>
          <h3 style={{ marginBottom: '0.5rem' }}>Paste many scripts at once</h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1rem', lineHeight: 1.5 }}>
            Put a line with just <code>---</code> between scripts. The first line of each script becomes its title. You can add views, tags and links afterwards with Edit.
          </p>
          <input className="input-field" style={{ marginBottom: '0.75rem' }} placeholder="Creator for all of these (e.g. Palak)" value={bulkCreator} onChange={e => setBulkCreator(e.target.value)} />
          <textarea
            className="input-field"
            placeholder={'First script…\n---\nSecond script…\n---\nThird script…'}
            value={bulkText}
            onChange={e => setBulkText(e.target.value)}
            style={{ minHeight: '260px', resize: 'vertical', marginBottom: '1rem', fontFamily: 'inherit' }}
          />
          <button className="btn" onClick={handleBulkSave} disabled={bulkPieces.length === 0}>
            Save {bulkPieces.length || ''} script{bulkPieces.length === 1 ? '' : 's'}
          </button>
        </div>
      )}

      {viralScripts.length > 0 && (
        <input className="input-field" style={{ marginBottom: '1.2rem' }} placeholder="🔍 Search title, creator, tags or script text" value={search} onChange={e => setSearch(e.target.value)} />
      )}

      {viralScripts.length === 0 && !mode ? (
        <div style={{ textAlign: 'center', padding: '3rem 1rem', background: 'rgba(255,255,255,0.02)', borderRadius: '12px' }}>
          <p style={{ color: 'var(--text-muted)' }}>No scripts yet. Click "+ Add Script" or "📋 Paste Many" to start.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.2rem' }}>
          {filtered.map(s => {
            const off = isOff(s);
            const open = openId === s.id;
            const lines = String(s.script || '').split('\n');
            const preview = open ? s.script : lines.slice(0, 6).join('\n') + (lines.length > 6 ? '\n…' : '');
            return (
              <div key={s.id} style={{
                background: 'rgba(255,255,255,0.04)', border: '1px solid var(--panel-border)', borderRadius: '10px',
                padding: '1.2rem', display: 'flex', flexDirection: 'column', opacity: off ? 0.5 : 1,
              }}>
                <h3 style={{ fontSize: '1.05rem', margin: '0 0 0.5rem' }}>{s.title}</h3>
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
                  {s.creator && <span style={{ ...chip, background: 'rgba(139,92,246,0.15)', color: '#c4b5fd' }}>✍️ {s.creator}</span>}
                  {formatViews(s.views) && <span style={{ ...chip, background: 'rgba(16,185,129,0.15)', color: '#6ee7b7' }}>👁 {formatViews(s.views)}</span>}
                  {String(s.tags || '').split(',').map(t => t.trim()).filter(Boolean).map(t => (
                    <span key={t} style={{ ...chip, background: 'rgba(255,255,255,0.06)', color: 'var(--text-muted)' }}>#{t}</span>
                  ))}
                  {off && <span style={{ ...chip, background: 'rgba(239,68,68,0.15)', color: '#fca5a5' }}>Off</span>}
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.5, flex: 1, whiteSpace: 'pre-wrap', margin: 0 }}>{preview}</p>
                {s.whyItWorked && <p style={{ fontSize: '0.8rem', color: '#fde68a', marginTop: '0.6rem' }}>💡 {s.whyItWorked}</p>}
                <div style={{ marginTop: '1rem', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '0.8rem', display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    {lines.length > 6 && (
                      <button className="btn btn-secondary" style={{ padding: '0.3rem 0.7rem', fontSize: '0.8rem' }} onClick={() => setOpenId(open ? null : s.id)}>
                        {open ? 'Show less' : 'Show full'}
                      </button>
                    )}
                    {s.link && (
                      <a className="btn btn-secondary" style={{ padding: '0.3rem 0.7rem', fontSize: '0.8rem' }} href={s.link} target="_blank" rel="noopener noreferrer">Reel ↗</a>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button className="btn btn-secondary" style={{ padding: '0.3rem 0.7rem', fontSize: '0.8rem' }} onClick={() => toggle(s)}>{off ? 'Turn On' : 'Turn Off'}</button>
                    <button className="btn btn-secondary" style={{ padding: '0.3rem 0.7rem', fontSize: '0.8rem' }} onClick={() => handleEdit(s)}>Edit</button>
                    <button className="btn btn-secondary" style={{ padding: '0.3rem 0.7rem', fontSize: '0.8rem', color: '#fca5a5' }} onClick={() => handleDelete(s)}>Delete</button>
                  </div>
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && search && <p style={{ color: 'var(--text-muted)' }}>No scripts match "{search}".</p>}
        </div>
      )}
    </div>
  );
}
