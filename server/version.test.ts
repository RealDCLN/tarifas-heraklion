// What the city server is made of, and that the web is in no city.
// Upstream had two more tests here that compared the server's dependencies with deploy/up.sh and deploy/caddy/Caddyfile; this fork does not carry those deploy scripts (see README, "Publish it").
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { test } from 'node:test';

/** Every file of ours that a file needs, and all that those need. */
function needs(file: string, all = new Set<string>(), web = false) {
  if (all.has(file)) return all;
  const text = readFileSync(file, 'utf8');
  if (web && /^'use client'/.test(text)) return all; // that is for the browser
  all.add(file);
  for (const [, , from] of text.matchAll(/\b(import|export)\b[^'";]*?\bfrom\s*['"]((?:\.|@\/)[^'"]+)['"]/g)) {
    const at = from.startsWith('@/') ? from.slice(2) : normalize(join(dirname(file), from)), found = [at, at + '.ts', at + '.tsx', at + '.js', at + '/index.ts'].find((f) => existsSync(f) && statSync(f).isFile());
    assert.ok(found, `${file}: ${from}`);
    needs(found, all, web);
  }
  if (/^import .* from '#here'/m.test(text)) needs(web ? 'src/here/web.js' : 'src/here/node.js', all, web); // package.json says so ...
  if (/^import .* from '#ground'/m.test(text)) needs(web ? 'src/here/web.js' : 'src/here/ground-node.js', all, web);
  if (!web) for (const [, name] of text.matchAll(/`\.\.\/cities\/\$\{id\}\/(\w+)\.js`/g)) needs(`src/cities/athens/${name}.js`, all, web); // the city that CITY_ID names
  for (const [, name] of text.matchAll(/\bpart\('(\w+)'\)/g)) needs(`src/cities/athens/${name}.js`, all, web); // ... and it reads these
  for (const [, name] of text.matchAll(/\bread\('(\w+)', of\)/g)) for (const of of ['map', 'south']) all.add(`public/${of}/${name}.json`); // server/traffic.ts
  return all;
}

test('all that the city server is made of is here', () => {
  const all = needs('server/index.ts'), names = new Set([...all].map((f) => f.replaceAll('\\', '/'))); // with /, as the imports are written
  assert.ok(all.size > 20 && names.has('src/game/nav.js') && names.has('public/map/graph.json'), [...all].join(' '));
});

test('the web is in no city, and nothing that it is made of asks for one', () => {
  const files = ['app', 'lib'].flatMap((dir) => readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f)).map((f) => join(dir, f)));
  assert.ok(files.length > 50);
  assert.deepEqual(files.filter((f) => needs(f, new Set(), true).has('src/here/web.js')), []);
});
