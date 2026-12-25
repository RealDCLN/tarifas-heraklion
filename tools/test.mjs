// Runs the tests of this repository. They are upstream's tests, written while Athens was the only city: they load Athens
// through #here (CITY_ID=athens) and read the Athens map in public/map. This fork's first city is Heraklion, which only
// changes what the web serves at /; the tools and these tests still see Athens as the loaded city unless CITY_ID says otherwise.
//   node tools/test.mjs [files or globs]        (no arguments: everything, as npm test)
import { spawn } from 'node:child_process';

const given = process.argv.slice(2);
const files = given.length ? given : ['server/*.test.ts', 'lib/*.test.ts', 'src/*/*.test.js', 'src/cities/*/*.test.js'];
const args = ['tsx', '--no-wasm-code-gc', '--test', ...files];
const child = spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', args, {
  stdio: 'inherit',
  env: { ...process.env, CITY_ID: process.env.CITY_ID || 'athens' }, // a test that needs another city sets it itself (lib/afar.test.ts runs under the default)
  shell: process.platform === 'win32', // npx.cmd needs a shell on Windows; the globs reach tsx as they are
});
child.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
child.on('error', (e) => {
  console.error(e.message);
  process.exit(1);
});
