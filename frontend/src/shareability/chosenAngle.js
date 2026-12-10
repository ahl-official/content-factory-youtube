// The text handed to Hooks, Scriptwriter and the later agents.
export function chosenAngleText(topic) {
  const a = topic.shareAngle;
  if (!a) return '';
  return `\n\n[CHOSEN SHARING ANGLE - build on this one]:\nAngle: ${a.name}\nCore idea: ${a.coreIdea}\nOpening hook: ${a.hook}\nViewer: ${a.audience}\nThey send it to: ${a.sharedWith}\nWhy they send it: ${a.whyShare}\nFormat: ${a.yapFormat}\nShow on camera: ${a.visual}`;
}
