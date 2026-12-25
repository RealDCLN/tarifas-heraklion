// What the game is called, whose game it is a fork of, and where its own source lives. Shared by pages, the menu and the server.
/** The name of the game, in capital letters as on the poster. The Heraklion edition is a fork of christosporios/tarifas. */
export const NAME = 'Ταρίφας';
export const EDITION = 'Ηράκλειο';
/** The repository this game was forked from, and its address. */
export const UPSTREAM = 'christosporios/tarifas';
export const UPSTREAM_URL = `https://github.com/${UPSTREAM}`;
/** This fork's repository: set NEXT_PUBLIC_REPO_URL when it lives under another account or name. */
export const REPO_URL = process.env.NEXT_PUBLIC_REPO_URL || 'https://github.com/RealDCLN/tarifas';
export const ISSUES_URL = `${REPO_URL}/issues`;
/** An address to write to, if whoever runs this copy wants one. Empty: there is no mail link. */
export const MAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || '';
