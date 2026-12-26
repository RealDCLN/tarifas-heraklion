import assert from 'node:assert/strict';
import { test } from 'node:test';

// a page that somebody has opened by the link of a friend, inside an app
const put = [];
Object.assign(globalThis, {
  location: new URL('https://www.tarifas.cab/?f=AEHKM&via=tv'), document: { referrer: '' }, sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  history: { state: null, replaceState: (_, __, to) => (put.push(String(to)), (globalThis.location = new URL(to, location))) },
});
const { arrived, came, friend, outside, sentWord } = await import('./where.js');

test('the code of a friend stays in the address until they drive, also on the way out of an app', () => {
  assert.deepEqual([friend(), came().friend, came().via], ['AEHKM', 'AEHKM', 'tv']);
  assert.equal(location.search, '?f=AEHKM');
  assert.equal(outside('Instagram', false).plain, 'https://www.tarifas.cab/?f=AEHKM&app=Instagram');
  arrived(), arrived(); // the server knows it by now
  assert.deepEqual([location.search, put.length, friend()], ['', 2, '']);
});
test('whoever was sent by a friend reads what the friend sees', () => {
  assert.deepEqual([sentWord(), sentWord({ is: 'new' }), sentWord({ is: 'own' })], ['', 'Σας έστειλε φίλος. Βλέπει πόση ώρα οδηγείτε.', 'Αυτός είναι ο δικός σας σύνδεσμος. Στείλτε τον σε φίλους.']);
});
