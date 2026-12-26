'use client';
import { useActionState, useOptimistic } from 'react';
import type { Mode } from '@/lib/settings';
import { speaks } from '../../actions';
import { useEdits } from '../only';
import { MODE, n1 } from '../say';

/** What it means, in a sentence. of: how many drive there now, and how many of them have paid. Null while the city does not say so. */
const means = (mode: Mode, of: { all: number; payers: number } | null) => ({
  open: `Μιλάει όποιος οδηγεί.${of?.all ? ` Έχουν πληρώσει ${n1(of.payers)} από τους ${n1(of.all)}.` : ''}`,
  paid: `Μιλάει όποιος έχει πάσο που αγόρασε${of?.all ? `, τώρα ${n1(of.payers)} από τους ${n1(of.all)}` : ''}. Δώρα και δωρεάν κωδικοί δεν μετράνε.`,
  closed: 'Δεν μιλάει κανένας οδηγός. Μιλάτε μόνο εσείς, από το κουμπί κάτω δεξιά.',
})[mode];

/** Who may speak on the wireless of one city. It asks nothing before it changes: whoever presses it is in a hurry, and it goes back the same way. */
export function Speaking({ city, name, mode, of }: { city: string; name: string; mode: Mode; of: { all: number; payers: number } | null }) {
  const edits = useEdits(), [told, act, busy] = useActionState(speaks, null), [now, show] = useOptimistic(mode);
  return (
    <form action={(f) => (show(f.get('to') as Mode), act(f))} data-city={city}>
      <input type="hidden" name="city" value={city} />
      <span className="sign">{name}</span>
      <div className="pick dark" role="group" aria-label={`Ποιος μιλάει, ${name}`}>{(Object.keys(MODE) as Mode[]).map((to) => <button key={to} name="to" value={to} aria-pressed={to === now} disabled={!edits || busy || to === mode}>{MODE[to]}</button>)}</div>
      <small className={told?.error ? 'bad' : undefined} role="status">{told?.error || means(now, of)}</small>
    </form>
  );
}
