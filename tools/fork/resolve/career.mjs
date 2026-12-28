// Resolver for src/ui/career.js. Keep upstream's new career page, but use this
// fork's GitHub issues link instead of the original author's contact address.
export default function resolve({ theirs } = {}) {
  if (typeof theirs !== 'string' || !theirs) return null;
  let out = theirs;
  if (!out.includes("import { ISSUES_URL } from '../links.js';")) {
    const anchor = "import { file } from '../files.js';";
    if (!out.includes(anchor)) return null;
    out = out.replace(anchor, () => `${anchor}\nimport { ISSUES_URL } from '../links.js';`);
  }
  out = out.replace(/^const MAIL = 'hello@tarifas\.cab';\r?\n/m, '');
  out = out.replace(/<a href="mailto:\$\{MAIL\}">\$\{MAIL\}<\/a>/g, '<a href="${ISSUES_URL}" target="_blank" rel="noopener">GitHub</a>');
  if (!out.includes('${ISSUES_URL}') || out.includes('hello@tarifas.cab')) return null;
  if (/^(<{7}|={7}|>{7})(\s|$)/m.test(out)) return null;
  return out;
}
