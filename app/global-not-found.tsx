import type { Metadata, Viewport } from 'next';
import './(text)/text.css';

export const metadata: Metadata = {
  title: 'Δεν βρήκαμε αυτή τη σελίδα – Ταρίφας Ηράκλειο',
  description: 'Η σελίδα που ψάχνετε δεν υπάρχει. Γυρίστε στο παιχνίδι ή δείτε πώς παίζεται.',
  robots: { index: false, follow: true },
};
export const viewport: Viewport = { themeColor: '#0d1016' };

/** The 404 for the whole site, with its own html and body because the site has more than one root layout. */
export default function GlobalNotFound() {
  return (
    <html lang="el">
      <body>
        <main>
          <h1>Δεν βρήκαμε αυτή τη σελίδα</h1>
          <p>Ο δρόμος που ψάχνετε δεν βγήκε πουθενά. Ίσως να έχει αλλάξει διεύθυνση, ή να μην υπήρξε ποτέ.</p>
          <p><a className="go" href="/">Πίσω στο παιχνίδι</a></p>
          <p><a href="/odigos">Πώς παίζεται</a> · <a href="/tarifes">Ταρίφες ταξί</a> · <a href="/nea">Τα νέα του παιχνιδιού</a></p>
        </main>
      </body>
    </html>
  );
}
