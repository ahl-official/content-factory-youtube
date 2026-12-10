// Everything chosen on a topic, in one object, so every agent after the
// Strategist writes for the same video.

const sameId = (a, b) => String(a ?? '') === String(b ?? '');

export function buildBrief(topic, { videoFormats = [], creatorReferences = [], activeCreatorId = null }) {
  const format = videoFormats.find(f => sameId(f.id, topic.videoFormatId));
  const creator = creatorReferences.find(c => sameId(c.id, topic.creatorId || activeCreatorId));
  return {
    title: topic.title,
    mustCover: (topic.videoNotes || '').trim(),
    angle: topic.shareAngle || null,
    format: format ? { name: format.name, baseType: format.baseType, rules: format.rules } : null,
    creator: creator ? { name: creator.name, style: creator.styleNotes || creator.notes || '' } : null,
    selectedHook: topic.selectedHook || '',
  };
}
