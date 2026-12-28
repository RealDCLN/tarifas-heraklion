import assert from 'node:assert/strict';
import { test } from 'node:test';

// No database at all, as in the free solo edition on Vercel.
Object.assign(process.env, { VERCEL: '1', DATABASE_URL: '' });
const { LONGEST, html, latest, out, shown } = await import('./updates'), { STATIC_UPDATES } = await import('./updates-static');

test('the built-in updates fit /nea and the menu, are newest first and have nothing unsafe in their HTML', () => {
  assert.ok(STATIC_UPDATES.length >= 8, 'enough for the menu sheet to offer «Όλα τα νέα»');
  assert.equal(new Set(STATIC_UPDATES.map((u) => u.id)).size, STATIC_UPDATES.length, 'ids are unique');
  for (const u of STATIC_UPDATES) {
    assert.match(u.id, /^[a-z0-9-]+$/, `${u.id}: URL-safe anchor id`);
    assert.ok(u.title.length > 0 && u.title.length <= LONGEST.title, `${u.title}: ${u.title.length} > ${LONGEST.title}`);
    assert.ok(u.text.length > 0 && u.text.length <= LONGEST.text, `${u.title}: ${u.text.length} > ${LONGEST.text}`);
    assert.ok(u.at instanceof Date && !Number.isNaN(+u.at), u.title);
    assert.equal(u.pinned, false);
    assert.equal(u.reload, false);
    assert.ok(!/<(?!\/?(p|a|br)\b)|href="(?!https?:|\/[^/])|" ?on/.test(html(u.text)), html(u.text));
  }
  assert.deepEqual(STATIC_UPDATES.map((u) => +u.at!), [...STATIC_UPDATES.map((u) => +u.at!)].sort((a, b) => b - a));
  assert.ok(+STATIC_UPDATES[0].at! >= +new Date('2026-12-28T20:00:00+02:00'), 'the top entry is the latest 28 Dec 2026 feature');
});

test('without a database the built-in updates stand in for /nea, the menu and /updates', async () => {
  const all = await shown();
  assert.ok(all.length >= 8);
  assert.deepEqual(all.map((u) => u.id), STATIC_UPDATES.filter((u) => +u.at! <= Date.now()).map((u) => u.id));
  assert.deepEqual((await out(1)).map((u) => u.id), [all[0].id]);
  assert.equal((await latest())?.title, all[0].title);
});
