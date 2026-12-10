import { useEffect, useRef, useState } from 'react';

// Dark dropdown with a one-line description under each option.
export default function Dropdown({ name, value, onChange, empty, options, missing }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const items = [{ id: '', name: empty }, ...options];
  const current = items.find(o => String(o.id) === String(value ?? '')) || items[0];

  useEffect(() => {
    if (!open) return;
    const outside = e => { if (!root.current?.contains(e.target)) setOpen(false); };
    const escape = e => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  const chosen = Boolean(current.id);
  return (
    <div ref={root} style={{ position: 'relative' }}>
      <div style={{ marginBottom: '0.35rem', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>{name}</div>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={`${name}: ${current.name}`} onClick={() => setOpen(!open)}
        style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', padding: '0.65rem 0.8rem', borderRadius: '10px', cursor: 'pointer', fontSize: '0.87rem', textAlign: 'left', color: chosen ? '#fff' : '#94a3b8', background: chosen ? 'rgba(99,102,241,0.14)' : 'rgba(0,0,0,0.35)', border: `1px solid ${open ? '#8b5cf6' : missing ? '#f59e0b' : chosen ? 'rgba(99,102,241,0.55)' : 'var(--panel-border)'}` }}>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{current.name}</span>
        <span style={{ fontSize: '0.7rem', color: '#a5b4fc' }}>{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div role="listbox" style={{ position: 'absolute', zIndex: 30, top: 'calc(100% + 6px)', left: 0, minWidth: '100%', width: 'max-content', maxWidth: '320px', maxHeight: '300px', overflowY: 'auto', padding: '0.35rem', borderRadius: '12px', background: '#151b2e', border: '1px solid rgba(139,92,246,0.45)', boxShadow: '0 16px 40px rgba(0,0,0,0.55)' }}>
          {items.map(o => {
            const isCurrent = String(o.id) === String(current.id);
            return (
              <button key={o.id} type="button" role="option" aria-selected={isCurrent}
                onClick={() => { onChange(o.id === '' ? null : String(o.id)); setOpen(false); }}
                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(139,92,246,0.22)'; }}
                onMouseLeave={e => { e.currentTarget.style.background = isCurrent ? 'rgba(99,102,241,0.18)' : 'transparent'; }}
                style={{ display: 'block', width: '100%', textAlign: 'left', padding: '0.55rem 0.7rem', borderRadius: '8px', border: 'none', cursor: 'pointer', color: '#f1f5f9', fontSize: '0.86rem', background: isCurrent ? 'rgba(99,102,241,0.18)' : 'transparent' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem' }}>
                  <span>{o.name}</span>
                  {isCurrent && <span style={{ color: '#22c55e' }}>✓</span>}
                </div>
                {o.hint && <div style={{ fontSize: '0.74rem', color: '#94a3b8', marginTop: '0.15rem', maxWidth: '280px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.hint}</div>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
