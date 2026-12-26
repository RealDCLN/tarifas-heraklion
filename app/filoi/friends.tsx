'use client';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import type { Friend, State } from '@/lib/friends';
import { Cab } from './cab';

const LONG = 10, ROOM = 3, MORE = 12; // minutes that each has to drive for longer than; seats; and how many others are listed under them
const post = (what: string, body: object) => fetch(`/play/${what}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

const copy = (text: string) => navigator.clipboard?.writeText(text).then(() => true, () => false) ?? Promise.resolve(false);

/** How long somebody has driven: minutes, and from an hour on halves of it (about() in lib/friends.ts). */
export function time(minutes: number) {
  if (minutes < 60) return minutes < 1 ? 'λίγο' : minutes === 1 ? '1 λεπτό' : `${minutes} λεπτά`;
  const h = Math.floor(minutes / 60), half = minutes % 60 ? '½' : '';
  return `${h}${half} ${h === 1 ? 'ώρα' : 'ώρες'}`;
}
/** What becomes of it. */
export const counts = ({ minutes, counts: is }: Friend) => (is ? 'μετράει' : is === false ? 'δεν μετράει' : minutes < LONG ? `θέλει ακόμα ${LONG - minutes}` : 'θέλει μία κούρσα');

const Name = ({ children }: { children: ReactNode }) => <header><a className="name" href="/">ΤΑΡΙΦΑΣ</a>{children}</header>;

export function Friends() {
  const [s, set] = useState<State | null>(), [wrong, fail] = useState(false), [did, say] = useState(''), first = useRef(true), field = useRef<HTMLSpanElement>(null);
  const look = useCallback(async () => {
    const key = new URLSearchParams(location.search).get('mine') || undefined, r = await post('friends', { key, ...(first.current && { first: true }) }).catch(() => null);
    if (!r?.ok) return fail(true);
    first.current = false;
    set((await r.json()).state), fail(false);
  }, []);
  useEffect(() => {
    look();
    const back = () => void (document.hidden || look()); // they have looked at something else, and somebody may have driven meanwhile
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [look]);

  if (s === null) return <Name><h1>Αυτή η προσφορά έχει κλείσει.</h1><p>Οδηγείτε όπως πάντα, δωρεάν. <a href="/">Στο παιχνίδι</a></p></Name>;
  const friends = s?.friends || [], seated = friends.slice(0, ROOM), others = friends.slice(ROOM), { pass, late } = s || {}, done = !!pass || late;
  const why = new Set(friends.map((f) => f.why)), phone = !!s && !!navigator.share && matchMedia('(pointer: coarse)').matches;
  const copied = async (text: string, what: string) => {
    if (await copy(text)) return say(what), setTimeout(() => say(''), 3000);
    if (field.current) getSelection()?.selectAllChildren(field.current); // the browser keeps the clipboard to itself: they press copy themselves
  };
  const send = () => {
    post('sent', {}).catch(() => {});
    if (!phone) return copied(s!.link, 'link');
    navigator.share({ text: 'Οδηγείς ταξί στην αληθινή Αθήνα, χωρίς GPS. Έλα κι εσύ:', url: s!.link }).catch(() => {}); // they have thought better of it
  };
  return (
    <>
      <Name>
        <h1>{pass?.is === 'over' ? 'Το πάσο που κερδίσατε τελείωσε.' : done ? 'Οδήγησαν και οι τρεις. Το πάσο είναι δικό σας.' : 'Φέρτε τρεις φίλους, πάρτε πάσο για τρεις μέρες.'}</h1>
        <p>{pass?.is === 'over' ? 'Κερδίζεται μία φορά. Οδηγείτε δωρεάν, όπως πριν.' : late ? 'Τα πάσα της ημέρας τελείωσαν. Το δικό σας έρχεται αύριο, σε αυτή τη σελίδα.' : done ? 'Μιλάτε με τους πελάτες και μπαίνετε χωρίς ουρά.' : 'Με το πάσο μιλάτε με τους πελάτες και μπαίνετε χωρίς ουρά.'}</p>
      </Name>
      <section className="seats" aria-label="Οι φίλοι σας">
        <Cab friends={seated} />
        <ul className="times">{[0, 1, 2].map((i) => <li key={i}>{seated[i] ? <><b>{time(seated[i].minutes)}</b>{counts(seated[i])}</> : 'ελεύθερη θέση'}</li>)}</ul>
        {s && (s.opened > 0 || friends.length > 0) && <p className="more">Άνοιξαν τον σύνδεσμο {Math.max(s.opened, friends.length)}. Οδήγησαν {friends.length}.</p>}
        {others.length > 0 && <p className="more">{others.length === 1 ? 'Ακόμα ένας' : 'Οι υπόλοιποι'}: {others.slice(0, MORE).map((f) => time(f.minutes)).join(', ')}{others.length > MORE && '…'}</p>}
        {!done && why.has('home') && <p className="more">Κάποιος δεν μετράει, γιατί έπαιξε από το ίδιο δίκτυο με εσάς.</p>}
        {!done && why.has('network') && <p className="more">Κάποιος δεν μετράει, γιατί από το δίκτυό του έχουν μετρήσει ήδη δύο.</p>}
      </section>
      {wrong && !s && <section className="link"><p role="alert">Δεν μπορέσαμε να φτιάξουμε τον σύνδεσμό σας.</p><button className="send" onClick={look}>Δοκιμάστε ξανά</button></section>}
      {pass && pass.is !== 'over' && (
        <section className="won">
          <div className="ticket"><b>Πάσο για 3 μέρες</b>{pass.is === 'new' ? 'Αρχίζει όταν το ξεκινήσετε.' : 'Έχει αρχίσει. Με τον κωδικό το παίρνετε και σε άλλη συσκευή.'}<p className="code">{pass.code}</p></div>
          <a className="send" href={pass.link}>{pass.is === 'new' ? 'Ξεκινήστε το τώρα' : 'Οδηγήστε με το πάσο'}</a>
        </section>
      )}
      {!done && !(wrong && !s) && (
        <section className="link" aria-busy={!s}>
          <button className="send" onClick={send} disabled={!s}>{did === 'link' && !phone ? 'Αντιγράφηκε' : phone ? 'Στείλτε τον σύνδεσμό σας' : 'Αντιγραφή συνδέσμου'}</button>
          <div className="addr"><span ref={field}>{s ? s.link.replace(/^https?:\/\/(www\.)?/, '') : '\u00a0'}</span>{phone && <button onClick={() => (post('sent', {}).catch(() => {}), copied(s!.link, 'link'))}>{did === 'link' ? 'Αντιγράφηκε' : 'Αντιγραφή'}</button>}</div>
          <p>Ή πείτε τους τον κωδικό <b>{s?.code || '\u2007'.repeat(5)}</b>. Τον γράφουν στο «Έχω κωδικό» πριν από την πρώτη τους κούρσα.</p>
          <p>Την πρώτη φορά κάθε φίλος μπαίνει μπροστά στην ουρά.</p>
        </section>
      )}
      {!done && (
        <section className="rules">
          <h2>Ποιος μετράει</h2>
          <ul>
            <li>Δεν έχει ξαναπαίξει και ήρθε από εσάς.</li>
            <li>Οδήγησε πάνω από {LONG} λεπτά συνολικά και τελείωσε μία κούρσα.</li>
            <li>Δεν παίζει από το δικό σας Wi-Fi. Από κάθε άλλο μετράνε μέχρι δύο.</li>
          </ul>
          <p>Το πάσο το κερδίζετε μία φορά. Βλέπετε μόνο πόση ώρα οδήγησε ο καθένας. Το ξέρουν και εκείνοι.</p>
          {friends.length > 0 && s && <p>Για να βλέπετε αυτή τη σελίδα και από άλλη συσκευή, <button onClick={() => copied(`${location.origin}/filoi?mine=${s.key}`, 'mine')}>{did === 'mine' ? 'αντιγράφηκε' : 'αντιγράψτε τη διεύθυνσή της'}</button>. Μην τη στείλετε σε φίλους.</p>}
          <p><a href="/oroi#friends">Όροι</a> <a href="/aporrito#friends">Τι κρατάμε</a></p>
        </section>
      )}
    </>
  );
}
