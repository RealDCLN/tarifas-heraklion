// What the game is called, whose game it is a fork of, and where its own source lives. Shared by pages, the menu and the server.
/** The name of the game in Greek as on the poster and in titles. The fork is an independent Heraklion edition of christosporios/tarifas. */
export const NAME = 'Ταρίφας Ηράκλειο';
/** The same name in Latin letters, for search engines and English. */
export const LATIN = 'Tarifas Heraklion';
/** The city this fork is about. */
export const EDITION = 'Ηράκλειο';
/** The original repository this game was forked from, and its address, kept for attribution and reference.
 *  Upstream (christosporios/tarifas) has been non-public since 2027-01-02 and this fork is now standalone;
 *  the address therefore no longer resolves and is not a live project link. */
export const UPSTREAM = 'christosporios/tarifas';
export const UPSTREAM_URL = `https://github.com/${UPSTREAM}`;
/** This fork's repository: set NEXT_PUBLIC_REPO_URL when it lives under another account or name. */
export const REPO_URL = process.env.NEXT_PUBLIC_REPO_URL || 'https://github.com/RealDCLN/tarifas-heraklion';
export const ISSUES_URL = `${REPO_URL}/issues`;
/** Who made this fork: the credit shown on the site, in the menu footer and in the page metadata. */
export const AUTHOR = 'DCLN';
export const AUTHOR_URL = 'https://github.com/RealDCLN';
/** An address to write to, if whoever runs this copy wants one. Empty: there is no mail link. */
export const MAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || '';
