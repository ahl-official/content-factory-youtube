import { useState } from 'react';

// Sharing angles (Strategist tab) and shareability score (Script tab).
// Everything is saved on the topic: shareAngles, shareAngle, shareScore.

const box = { background: 'rgba(236,72,153,0.07)', border: '1px solid rgba(236,72,153,0.3)', borderRadius: '10px', padding: '1rem 1.25rem', marginBottom: '1.25rem' };
const heading = { fontSize: '0.82rem', fontWeight: 700, color: '#f9a8d4', textTransform: 'uppercase', letterSpacing: '0.5px' };
const muted = { color: 'var(--text-muted)', fontSize: '0.82rem', margin: '0.4rem 0 0 0' };
const row = { display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' };
const smallButton = { padding: '0.4rem 0.9rem', fontSize: '0.82rem' };

const sameId = (a, b) => String(a ?? '') === String(b ?? '');

// Small fingerprint so a score can be marked out of date without storing the script twice.
const fingerprint = text => {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return `${text.length}:${h}`;
};

function useShareRequest({ apiUrl, setError }) {
  const [busy, setBusy] = useState(false);
  const run = async (path, body, onData) => {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`${apiUrl}/shareability/${path}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `Error ${res.status}`);
      onData(await res.json());
    } catch (e) {
      setError(`Shareability failed: ${e.message}`);
    } finally {
      setBusy(false);
    }
  };
  return [busy, run];
}

function requestContext({ topic, brandVoices, targetAudiences, sirStyleGuide }) {
  const brand = brandVoices.find(b => sameId(b.id, topic.brandVoiceId));
  const audience = targetAudiences.find(a => sameId(a.id, topic.targetAudienceId));
  return {
    topic: topic.title,
    brandVoice: brand ? { name: brand.name, tone: brand.tone, rules: brand.rules } : null,
    targetAudience: audience ? audience.notes : null,
    sirStyleGuide,
  };
}

export function ShareAngles({ topic, updateTopic, apiUrl, setError, brandVoices, targetAudiences, sirStyleGuide, notes }) {
  const [busy, run] = useShareRequest({ apiUrl, setError });
  const result = topic.shareAngles;
  const chosen = topic.shareAngle;
  const [openIndex, setOpenIndex] = useState(null);

  const generate = () => run('angles',
    { ...requestContext({ topic, brandVoices, targetAudiences, sirStyleGuide }), notes },
    data => updateTopic(topic.id, { shareAngles: data, shareAngle: null }));

  return (
    <div style={box}>
      <div style={row}>
        <span style={heading}>🔁 Sharing angles</span>
        <button type="button" className="btn" style={smallButton} onClick={generate} disabled={busy || !topic.brandVoiceId}>
          {busy ? 'Finding angles…' : result ? 'Regenerate 5 angles' : 'Get 5 sharing angles'}
        </button>
      </div>
      <p style={muted}>
        {chosen
          ? `Using "${chosen.name}". Hooks, Script and the later agents will build on it.`
          : topic.brandVoiceId ? 'Pick one angle before running Hooks and Script.' : 'Pick a brand at the top first.'}
      </p>

      {result?.verdict && <p style={{ fontSize: '0.85rem', color: '#fce7f3', margin: '0.6rem 0 0 0' }}>{result.verdict}</p>}

      {result?.angles?.map((a, i) => {
        const isChosen = chosen?.name === a.name && chosen?.hook === a.hook;
        return (
          <div key={i} style={{ marginTop: '0.75rem', padding: '0.85rem 1rem', borderRadius: '8px', background: 'rgba(0,0,0,0.3)', border: `1px solid ${isChosen ? '#22c55e' : 'rgba(255,255,255,0.08)'}`, fontSize: '0.84rem', lineHeight: 1.6 }}>
            <div style={row}>
              <strong style={{ color: '#fff' }}>{i + 1}. {a.name}{result.recommended === i + 1 ? ' ⭐ Recommended' : ''}</strong>
              <button type="button" className={`btn ${isChosen ? '' : 'btn-secondary'}`} style={smallButton}
                onClick={() => updateTopic(topic.id, { shareAngle: isChosen ? null : a, shareScore: null })}>
                {isChosen ? '✓ Chosen' : 'Use this angle'}
              </button>
            </div>
            <div style={{ color: '#fff' }}>“{a.hook}”</div>
            <div style={{ color: '#a5b4fc' }}>Sends it to: {a.sharedWith}</div>
            <button type="button" onClick={() => setOpenIndex(openIndex === i ? null : i)}
              style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.78rem', padding: '0.2rem 0' }}>
              {openIndex === i ? '▾ Hide details' : '▸ Details'}
            </button>
            {openIndex === i && (
              <div>
                <div>{a.coreIdea}</div>
                <div><b>Viewer:</b> {a.audience}</div>
                <div><b>Why they send it:</b> {a.whyShare}</div>
                <div><b>Show:</b> {a.visual}</div>
                <div style={{ color: '#a5b4fc' }}>{[a.yapFormat, ...(a.stepps || [])].filter(v => v && v !== 'None').join(' · ')}</div>
                <div style={{ color: '#fca5a5' }}><b>Weak point:</b> {a.weakness}</div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function ShareScore({ topic, updateTopic, apiUrl, setError, brandVoices, targetAudiences, sirStyleGuide, script }) {
  const [busy, run] = useShareRequest({ apiUrl, setError });
  const result = topic.shareScore;
  const outOfDate = result && script && result.scriptFingerprint !== fingerprint(script);

  const score = () => run('score',
    { ...requestContext({ topic, brandVoices, targetAudiences, sirStyleGuide }), script, angle: topic.shareAngle || null, mustCover: topic.videoNotes || '' },
    data => updateTopic(topic.id, { shareScore: { ...data, scriptFingerprint: fingerprint(script) } }));

  return (
    <div style={box}>
      <div style={row}>
        <span style={heading}>🔁 Shareability score{result ? `: ${result.total}/${result.max}` : ''}</span>
        <button type="button" className="btn" style={smallButton} onClick={score} disabled={busy || !script || !topic.brandVoiceId}>
          {busy ? 'Scoring…' : result ? 'Score again' : 'Score this script'}
        </button>
      </div>
      {!script && <p style={muted}>Run the Scriptwriter first.</p>}
      {outOfDate && <p style={{ ...muted, color: '#fbbf24' }}>The script changed after this score. Score it again.</p>}

      {result && (
        <div style={{ marginTop: '0.75rem', fontSize: '0.84rem', lineHeight: 1.6 }}>
          {result.onTopic === false && <div style={{ color: '#f87171', fontWeight: 700 }}>⚠️ Off topic: {result.topicNote} Rewrite it, whatever the score.</div>}
          <div style={{ color: '#fce7f3' }}>{result.verdict}</div>
          <div><b>Who sends it to whom:</b> {result.sharedWith}</div>
          <ul style={{ margin: '0.5rem 0', paddingLeft: '1.2rem' }}>
            {result.scores?.map(s => <li key={s.key}><b>{s.label}: {s.score}/5</b> — {s.reason}</li>)}
          </ul>
          {result.weakest?.map((w, i) => (
            <div key={i} style={{ marginTop: '0.6rem', padding: '0.7rem 0.9rem', borderRadius: '8px', background: 'rgba(0,0,0,0.3)' }}>
              <div style={{ color: '#fca5a5' }}>“{w.line}” — {w.problem}</div>
              <div style={{ color: '#86efac' }}><b>Try:</b> {w.rewrite}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
