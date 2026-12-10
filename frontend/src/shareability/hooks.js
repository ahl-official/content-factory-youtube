// Splits the Hook Specialist's text into separate hooks so one can be chosen.

const HEADING = /^[ \t]*(?:#{1,4}[ \t]*\**|\*\*)[ \t]*Hook[ \t]*#?[ \t]*(\d+)\b.*$/i;

const clean = v => v.replace(/\*\*/g, '').trim();

export function parseHooks(output) {
  const hooks = [];
  let current = null;
  for (const line of String(output || '').split('\n')) {
    const start = line.match(HEADING);
    if (start) {
      current = { number: Number(start[1]), lines: [line], fields: [] };
      hooks.push(current);
      continue;
    }
    // Any other heading (a summary or recommendation) ends the current hook.
    if (/^[ \t]*#{1,4}[ \t]/.test(line)) current = null;
    if (!current) continue;
    current.lines.push(line);
    const field = line.match(/^[ \t]*(?:[-*•][ \t]+)?\*\*(.+?)\*\*[ \t]*:?[ \t]*(.*)$/);
    if (field) current.fields.push({ name: clean(field[1]).replace(/:$/, ''), value: clean(field[2]) });
  }
  return hooks.map(h => ({ number: h.number, fields: h.fields, text: h.lines.join('\n').trim() }));
}
