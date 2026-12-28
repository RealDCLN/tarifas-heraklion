// Runs as Vercel's Ignored Build Step: exit 0 cancels the build, exit 1 continues it.
// Only production deployments build, and only when something besides docs, README/CREDITS or workflows changed.
// Preview deployments (branches other than main, PRs) are skipped, so frequent work does not wait on Vercel builds.
import { execFileSync } from 'node:child_process';

if (process.env.VERCEL_ENV !== 'production') process.exit(0);

let changed;
try {
  changed = execFileSync('git', ['diff', '--name-only', 'HEAD^', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    .split(/\r?\n/).filter(Boolean);
} catch {
  process.exit(1); // no history to judge by: build
}

// Tests and fork tooling do not change what the site serves: a push with only those does not need a build.
const runtime = changed.some((f) => !/^(docs\/|.*\.md$|\.github\/|tools\/ignore-build\.mjs$|LICENSE$|tools\/fork\/|tools\/test\.mjs$|tools\/check-public\.mjs$|src\/.*\.test\.js$|lib\/.*\.test\.ts$)/.test(f));
process.exit(runtime ? 1 : 0);
