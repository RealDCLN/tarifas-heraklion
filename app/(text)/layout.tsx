import { MAIL, REPO_URL, UPSTREAM, UPSTREAM_URL } from '@/lib/site';
import './text.css';

export default function TextLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="el">
      <body>
        {children}
        <footer><a href="/">Ταρίφας Ηράκλειο</a> <a href="/odigos">Πώς παίζεται</a> <a href="/nea">Τα νέα του παιχνιδιού</a> <a href="/tarifes">Ταρίφες ταξί</a> <a href="/aporrito">Τι κρατάμε</a> <a href={UPSTREAM_URL} target="_blank" rel="noopener">Fork του {UPSTREAM}</a> <a href={REPO_URL} target="_blank" rel="noopener">Πηγαίος κώδικας</a>{MAIL && <a href={`mailto:${MAIL}`}>{MAIL}</a>}</footer>
      </body>
    </html>
  );
}
