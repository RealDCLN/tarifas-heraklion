// The city of this process: CITY_ID says which, and without it is Heraklion, the first city of this fork. For the city server, the tools and the tests. See page.js.
const id = process.env.CITY_ID || 'heraklion';

export const [CITY, ROADS] = (await Promise.all([import(`../cities/${id}/city.js`), import(`../cities/${id}/roads.js`)])).map((m) => m.default);
/** Here nobody has to: it is settled. */
export const settle = () => {};
