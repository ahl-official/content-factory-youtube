import { parseHooks } from './hooks';

const find = (hook, pattern) => hook.fields.find(f => pattern.test(f.name))?.value || '';

export default function HookPicker({ output, selected, onSelect, onNext }) {
  const hooks = parseHooks(output);

  return (
    <div>
      <p style={{ fontSize: '0.85rem', margin: '0 0 0.75rem 0', color: selected ? '#86efac' : '#fbbf24' }}>
        {selected ? 'Hook chosen. The next agents will use only this one.' : 'Choose one hook. The next agents will build on it.'}
      </p>

      {hooks.map((hook, i) => {
        const isChosen = selected === hook.text;
        const spoken = find(hook, /spoken/i);
        const screenText = find(hook, /on-?screen|text/i);
        const visual = find(hook, /visual/i);
        return (
          <div key={i} style={{ marginBottom: '0.75rem', padding: '1rem 1.1rem', borderRadius: '10px', background: isChosen ? 'rgba(34,197,94,0.08)' : 'rgba(0,0,0,0.35)', border: `2px solid ${isChosen ? '#22c55e' : 'rgba(139,92,246,0.25)'}`, fontSize: '0.86rem', lineHeight: 1.6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
              <strong style={{ color: '#c4b5fd' }}>Hook {hook.number}{find(hook, /type/i) ? ` · ${find(hook, /type/i)}` : ''}</strong>
              <button type="button" className={`btn ${isChosen ? '' : 'btn-secondary'}`} style={{ padding: '0.4rem 1rem', fontSize: '0.82rem' }}
                onClick={() => onSelect(isChosen ? null : hook.text)}>
                {isChosen ? '✓ Selected' : 'Use this hook'}
              </button>
            </div>
            {spoken && <div style={{ color: '#fff', fontSize: '1rem', marginBottom: '0.35rem' }}>{spoken}</div>}
            {screenText && <div><b>On screen:</b> {screenText}</div>}
            {visual && <div><b>First 3 seconds:</b> {visual}</div>}
            <details style={{ marginTop: '0.35rem' }}>
              <summary style={{ cursor: 'pointer', color: 'var(--text-muted)', fontSize: '0.78rem' }}>Full details</summary>
              <div style={{ whiteSpace: 'pre-wrap', color: '#cbd5e1', marginTop: '0.35rem' }}>{hook.text.split('\n').slice(1).join('\n').replace(/\*\*/g, '')}</div>
            </details>
          </div>
        );
      })}

      {selected && onNext && (
        <button type="button" className="btn" style={{ padding: '0.5rem 1.1rem', fontSize: '0.85rem' }} onClick={onNext}>
          Next: Storytelling &amp; Retention →
        </button>
      )}
    </div>
  );
}
