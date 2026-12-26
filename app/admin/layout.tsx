import type { Metadata } from 'next';
import './admin.css';

export const metadata: Metadata = { title: { default: 'Σύνοψη – Ταρίφας Ηράκλειο', template: '%s – Ταρίφας Ηράκλειο' }, robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="el">
      <body>{children}</body>
    </html>
  );
}
