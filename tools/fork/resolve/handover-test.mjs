// Resolver for server/handover.test.ts. The fork's first city is Heraklion, not
// Athens, so the city server websocket path comes from doorOf(CITY_ID).
export default function resolve({ theirs } = {}) {
  if (typeof theirs !== 'string' || !theirs) return null;
  const nl = theirs.includes('\r\n') ? '\r\n' : '\n';
  let out = theirs;

  if (!out.includes("import { doorOf } from '../src/cities/signs.js';")) {
    const anchor = "import { WebSocket } from 'ws';";
    if (!out.includes(anchor)) return null;
    out = out.replace(anchor, () => `${anchor}${nl}import { doorOf } from '../src/cities/signs.js';`);
  }
  if (!out.includes('const door = doorOf(')) {
    const anchor = "  const page = async (port: number, id: string, what = 'join') => {";
    if (!out.includes(anchor)) return null;
    out = out.replace(anchor, () => `${anchor}${nl}    const door = doorOf(process.env.CITY_ID || 'heraklion').path; // /city for the first city, /city/<id> for another`);
  }
  if (out.includes('`ws://127.0.0.1:${port}/city`')) {
    out = out.replace('`ws://127.0.0.1:${port}/city`', '`ws://127.0.0.1:${port}${door}`');
  }
  if (!out.includes("import { doorOf } from '../src/cities/signs.js';") || !out.includes('${port}${door}')) return null;
  return out;
}
