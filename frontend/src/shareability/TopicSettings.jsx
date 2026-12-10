import Dropdown from './Dropdown';

// The choices every agent follows, shown above the step tabs on each topic.

const label = { display: 'block', marginBottom: '0.35rem', fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px' };
// First line of a longer description, shown under each option.
const withHint = (list, ...keys) => list.map(o => ({
  id: o.id,
  name: o.name,
  hint: String(keys.map(k => o[k]).find(Boolean) || '').replace(/\s+/g, ' ').trim(),
}));

export default function TopicSettings({ topic, updateTopic, brandVoices = [], targetAudiences = [], videoFormats = [], creatorReferences = [], thumbnailStyles = [], editingStyles = [] }) {
  const set = changes => updateTopic(topic.id, changes);
  const hasAlchemane = brandVoices.some(b => /alchemane/i.test(b.name));
  const angle = topic.shareAngle;

  return (
    <div style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid var(--panel-border)', borderRadius: '12px', padding: '1rem 1.25rem', marginBottom: '1.25rem' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '0.75rem' }}>
        <Dropdown name="1. Brand" value={topic.brandVoiceId} empty="Pick a brand…" options={withHint(brandVoices, 'tone')} missing={!topic.brandVoiceId}
          // Angles and score belong to one brand, so changing it clears them.
          onChange={v => set({ brandVoiceId: v, shareAngles: null, shareAngle: null, shareScore: null, selectedHook: null })} />
        <Dropdown name="2. Audience" value={topic.targetAudienceId} empty="General audience" options={withHint(targetAudiences, 'notes')}
          onChange={v => set({ targetAudienceId: v })} />
        <Dropdown name="3. Video format" value={topic.videoFormatId} empty="Standard reel" options={withHint(videoFormats, 'rules')}
          onChange={v => set({ videoFormatId: v })} />
        <Dropdown name="4. Creator style" value={topic.creatorId} empty="Playbook default" options={withHint(creatorReferences, 'styleNotes', 'notes')}
          onChange={v => set({ creatorId: v })} />
      </div>

      <div style={{ marginTop: '0.75rem' }}>
        <label style={label}>5. What must this video explain?</label>
        <textarea className="input-field" rows={3} value={topic.videoNotes || ''}
          onChange={e => set({ videoNotes: e.target.value })}
          placeholder="The points and real facts the script must cover, e.g. the actual steps of how we make a hair patch. The script will not make facts up."
          style={{ fontSize: '0.85rem', resize: 'vertical' }} />
      </div>

      <div style={{ marginTop: '0.6rem', fontSize: '0.82rem', color: angle ? '#86efac' : '#fbbf24' }}>
        {angle ? `🔁 Sharing angle: ${angle.name} — sends it to: ${angle.sharedWith}` : '🔁 No sharing angle chosen yet. Pick one in step 1 before Hooks and Script.'}
      </div>
      <div style={{ marginTop: '0.3rem', fontSize: '0.82rem', color: topic.selectedHook ? '#86efac' : 'var(--text-muted)' }}>
        {topic.selectedHook ? '🪝 Hook selected in step 2.' : '🪝 No hook selected yet.'}
      </div>
      {!hasAlchemane && <div style={{ marginTop: '0.35rem', fontSize: '0.78rem', color: 'var(--text-muted)' }}>For Alchemane, add it under Brand Voices.</div>}

      <details style={{ marginTop: '0.6rem' }}>
        <summary style={{ cursor: 'pointer', fontSize: '0.8rem', color: 'var(--text-muted)' }}>Thumbnail and editing style</summary>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '0.75rem', marginTop: '0.6rem' }}>
          <Dropdown name="Thumbnail style" value={topic.thumbnailStyleId} empty="Default" options={withHint(thumbnailStyles, 'rules')} onChange={v => set({ thumbnailStyleId: v })} />
          <Dropdown name="Editing style" value={topic.editingStyleId} empty="Default" options={withHint(editingStyles, 'rules')} onChange={v => set({ editingStyleId: v })} />
        </div>
      </details>
    </div>
  );
}
