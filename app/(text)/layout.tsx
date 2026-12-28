import type { Viewport } from 'next';
import { AUTHOR, AUTHOR_URL, MAIL, REPO_URL, SOLO, UPSTREAM, UPSTREAM_URL } from '@/lib/site';
import './text.css';

export const viewport: Viewport = { themeColor: '#0d1016' };

export default function TextLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="el">
      <body>
        {children}
        <footer><a href="/">Ταρίφας Ηράκλειο</a> <a href="/odigos">Πώς παίζεται</a> <a href="/nea">Τα νέα του παιχνιδιού</a> <a href="/tarifes">Ταρίφες ταξί</a>{!SOLO && <a href="/filoi">Φέρτε φίλους</a>} <a href="/aporrito">Τι κρατάμε</a>{!SOLO && <a href="/oroi">Όροι</a>} <a href={UPSTREAM_URL} target="_blank" rel="noopener">Fork του {UPSTREAM}</a> <a href={REPO_URL} target="_blank" rel="noopener">Πηγαίος κώδικας</a>{MAIL && <a href={`mailto:${MAIL}`}>{MAIL}</a>} <span className="by" style={{ whiteSpace: 'nowrap' }}>Φτιαγμένο από τον <a href={AUTHOR_URL} target="_blank" rel="noopener">{AUTHOR}</a></span></footer>
      </body>
    </html>
  );
}
