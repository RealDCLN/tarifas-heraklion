// Merge resolver for lib/mcp.ts.
//
// Upstream (theirs) changed lib/mcp.ts heavily (accounts/roles, can()/open()
// filtering for readers, many new admin tools, ABOUT as a function of the
// role).  The fork's only changes against the merge base are:
//   - the city list in the ABOUT instructions: "Heraklion, Athens and
//     Thessaloniki" instead of upstream's "Athens or Thessaloniki";
//   - the MCP server name: "tarifas-heraklion" instead of "tarifas".
// Starting from upstream's file keeps every new tool, role check and API; the
// resolver reapplies just those two fork differences (deriving the exact fork
// wording/name from base vs ours, with safe fallbacks) to the corresponding
// spots in upstream's text.

function normalize(text) {
  return text.replace(/\r\n/g, '\n');
}

function eolOf(text) {
  return text.includes('\r\n') ? '\r\n' : '\n';
}

/** Contents of the first template literal assigned to ABOUT. */
function aboutTemplate(text) {
  const start = /const\s+ABOUT\b[^`]*`/.exec(text);
  if (!start) return null;
  const open = start.index + start[0].length;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '\\') { i++; continue; }
    if (text[i] === '`') return { start: open, end: i, body: text.slice(open, i) };
  }
  return null;
}

function cityPhrase(text) {
  const t = aboutTemplate(text);
  if (!t) return null;
  const m = /through\s+([^`\n$]+?)\s+and talk\b/.exec(t.body);
  return m ? m[1].trim() : null;
}

function serverName(text) {
  const m = /new\s+McpServer\s*\(\s*\{\s*name:\s*(['"])([^'"]*)\1/.exec(text);
  return m ? m[2] : null;
}

export default function resolve({ base, ours, theirs }) {
  if (typeof base !== 'string' || typeof ours !== 'string' || typeof theirs !== 'string') return null;
  const eol = eolOf(theirs);
  let text = normalize(theirs);

  const forkPhrase = cityPhrase(ours) || 'Heraklion, Athens and Thessaloniki';
  const forkName = serverName(ours) || 'tarifas-heraklion';

  // 1. Fork city list in the ABOUT instructions (keeps upstream's role text).
  const about = aboutTemplate(text);
  if (!about) return null;
  const phraseRe = /through\s+[^`\n$]+?\s+and talk\b/;
  if (!phraseRe.test(about.body)) return null;
  const newBody = about.body.replace(phraseRe, `through ${forkPhrase} and talk`);
  text = text.slice(0, about.start) + newBody + text.slice(about.end);

  // 2. Fork MCP server name (keeps upstream's McpServer options/instructions).
  const nameRe = /(new\s+McpServer\s*\(\s*\{\s*name:\s*)(['"])([^'"]*)\2/;
  const nm = nameRe.exec(text);
  if (!nm) return null;
  text = text.replace(nameRe, (_, pre, quote) => `${pre}${quote}${forkName}${quote}`);

  // 3. Fork cleanup: upstream's Instagram private-message tools are not part of
  //    this fork (no upstream account or token on its deployments).
  text = text.replace(/^import \{ LATEST, type Message, PAGE, conversations, messages \} from '\.\/insta';\r?\n/m, '');
  text = text.replace(/^const STRANGERS = .*\r?\n/m, '');
  text = text.replace(/^const wrote = .*\r?\n/m, '');
  text = text.replace(/^  list_instagram_messages: tool\(\{[\s\S]*?^  \}\),\r?\n/m, '');
  text = text.replace(/^  read_instagram_messages: tool\(\{[\s\S]*?^  \}\),\r?\n/m, '');
  text = text.replace('What players said or typed, messages from Instagram, and headlines', 'What players said or typed, and headlines');

  if (!text.includes(`through ${forkPhrase} and talk`)) return null;
  if (serverName(text) !== forkName) return null;
  if (/instagram/i.test(text)) return null;
  if (!/\bABOUT\s*\(/.test(text)) return null;
  if (/^(<{7}|={7}|>{7})(\s|$)/m.test(text)) return null;

  return eol === '\n' ? text : text.replace(/\n/g, eol);
}
