import type { Metadata } from 'next';
import { requireReader } from '@/lib/admin';
import { built } from '@/lib/city';
import { CUTS, KEEP, SPAN, wireless } from '@/lib/moderate';
import { PACK, WITHIN } from '@/lib/shield';
import { taped } from '@/lib/tapes';
import { APART, DAILY, ENOUGH, thanked } from '@/lib/thanks';
import { guard, moderate, record, thank, wireless as turn } from '../../../actions';
import { Head } from '../../head';
import { Only } from '../../only';
import { CLOCK, at, dayName, long, n1 } from '../../say';

export const metadata: Metadata = { title: 'Ρυθμίσεις του ασυρμάτου' };

/** The switches of the wireless: whether there is one at all, whether AI checks what is said on it, whether its sound is kept, whether it looks after children and after one whom several go for, and whether those who talk like cabbies are thanked. */
export default async function Page() {
  await requireReader();
  const [w, days, sound] = await Promise.all([wireless(), thanked(), taped()]), many = built().length > 1;
  return (
    <>
      <Head title="Ασύρματος" />
      <div className="forms">
        <form className="form" action={turn}>
          <h2>Ασύρματος <span className="soft">{w.radio ? 'ανοιχτός' : 'κλειστός'}{many && ' σε όλες τις πόλεις'}</span></h2>
          <p className="soft">{w.radio ? 'Οι οδηγοί μιλούν μεταξύ τους με τη φωνή τους, ένας κάθε φορά. Τους ακούν και όσοι περιμένουν στην ουρά ή τον ανοίξουν από την αρχική σελίδα, κι εσείς με τη μπάρα κάτω δεξιά. Όποιον βάλουν δέκα σε σίγαση, δεν μιλάει για 10 λεπτά. Αν τον κλείσετε, εξαφανίζεται αμέσως από το παιχνίδι, σε όλες τις πόλεις. Για να τον ακούν χωρίς να μιλούν, ή για μία πόλη μόνο, υπάρχει το «Ποιος μιλάει» στην Κοινότητα.' : 'Οι οδηγοί θα μπορούν να μιλούν μεταξύ τους με τη φωνή τους, και θα τους ακούν και όσοι περιμένουν στην ουρά ή τον ανοίξουν από την αρχική σελίδα. Όσο είναι κλειστός δεν αναφέρεται πουθενά στο παιχνίδι.'}</p>
          <input type="hidden" name="to" value={w.radio ? 'off' : 'on'} />
          <Only><button className={w.radio ? 'plain' : 'go'}>{w.radio ? 'Κλείστε τον' : 'Ανοίξτε τον'}</button></Only>
        </form>
        <form className="form" action={moderate}>
          <h2>Έλεγχος με AI <span className="soft">{w.moderate ? 'ενεργός' : 'ανενεργός'}</span></h2>
          <p className="soft">{w.moderate ? '' : 'Αν τον ενεργοποιήσετε: '}Ό,τι λένε οι οδηγοί γράφεται σε κείμενο και το ελέγχει AI. Οι βρισιές περνάνε. Προειδοποίηση φέρνουν μόνο η επίθεση σε παίκτη, το μίσος και οι ακραίες χυδαιότητες. Τότε ο οδηγός ακούει αλλά δεν μιλάει: {CUTS[0].is} την πρώτη φορά, {CUTS[1].is} τη δεύτερη μέσα σε {SPAN} μέρες, {CUTS[2].is} κάθε επόμενη. Ό,τι λέτε εσείς από το κέντρο γράφεται κι αυτό, αλλά δεν ελέγχεται. Το κείμενο σβήνεται σε {KEEP} ώρες.</p>
          <input type="hidden" name="to" value={w.moderate ? 'off' : 'on'} />
          <Only><button className={w.moderate ? 'plain' : 'go'}>{w.moderate ? 'Απενεργοποίηση ελέγχου' : 'Ενεργοποίηση ελέγχου'}</button></Only>
        </form>
        <form className="form" action={guard}>
          <h2>Παιδιά, και πολλοί εναντίον ενός <span className="soft">{{ on: 'ενεργό', watch: 'δοκιμή', off: 'ανενεργό' }[w.guard]}</span></h2>
          <p className="soft">Όποιος πει ότι είναι κάτω από 18 δεν μιλάει στον ασύρματο για μία εβδομάδα και συνεχίζει να παίζει. Δεν είναι προειδοποίηση, και το διαβάζει με καλό τρόπο. Όταν τουλάχιστον {PACK} οδηγοί τα βάλουν με έναν μέσα σε {WITHIN / 60e3} λεπτά, παίρνουν όλοι προειδοποίηση, ακόμα και για λόγια που ένα ένα περνάνε. Όποιον κυνηγάνε, δεν κόβεται επειδή απαντάει. Σας έρχεται και ένα σύντομο email με σύνδεσμο. Στη δοκιμή δεν κόβεται κανείς και δεν φεύγει email: γράφεται μόνο δίπλα στη γραμμή ποιος θα κοβόταν.{!w.moderate && ' Δουλεύει μόνο όσο ο έλεγχος είναι ενεργός.'}</p>
          <Only><div className="row">{([['on', 'Ενεργοποίηση'], ['watch', 'Μόνο δοκιμή'], ['off', 'Απενεργοποίηση']] as const).filter(([to]) => to !== w.guard).map(([to, is]) => <button key={to} name="to" value={to} className={to === 'on' ? 'go' : 'plain'}>{is}</button>)}</div></Only>
        </form>
        <form className="form" action={record}>
          <h2>Ηχογράφηση <span className="soft">{w.tape ? 'ενεργή' : 'ανενεργή'}</span></h2>
          <p className="soft">{w.tape ? '' : 'Αν την ενεργοποιήσετε: '}Μαζί με το κείμενο κρατιέται και ο ήχος. Ακούτε κάθε γραμμή στο «Τι ειπώθηκε», και σβήνεται σε {KEEP} ώρες. Ηχογραφούνται μόνο όσοι οδηγοί διάβασαν ότι ηχογραφείται και το δέχτηκαν, όχι όσα λέτε εσείς από το κέντρο. Ό,τι χρειάζεται για καταγγελία το κρατάτε περισσότερο από τα «Φυλαγμένα». Τον ήχο τον ακούνε μόνο οι διαχειριστές.{!w.moderate && ' Δουλεύει μόνο όσο ο έλεγχος είναι ενεργός.'}</p>
          {sound.n > 0 && <p className="soft">Τώρα υπάρχουν {n1(sound.n)} γραμμές με ήχο, {long(sound.secs)} και {n1(sound.bytes / 1e6)} MB. Η πιο παλιά είναι {at(sound.oldest!, { weekday: 'long', ...CLOCK })}.</p>}
          <input type="hidden" name="to" value={w.tape ? 'off' : 'on'} />
          <Only><button className={w.tape ? 'plain' : 'go'}>{w.tape ? 'Απενεργοποίηση ηχογράφησης' : 'Ενεργοποίηση ηχογράφησης'}</button></Only>
        </form>
        <section className="form">
          <h2>Ευχαριστώ στους οδηγούς <span className="soft">{w.thanks === 'on' ? 'ενεργό' : 'ανενεργό'}</span></h2>
          <p className="soft">Όποιος μιλάει στους συναδέλφους σαν αληθινός ταρίφας, για δουλειά, κίνηση, βροχή ή πελάτες, βλέπει ένα ευχαριστώ και παίρνει μισό αστέρι στη χειρότερη από τις τελευταίες κούρσες του. Το πολύ μία φορά στα {APART} λεπτά και {DAILY} τη μέρα. Όποιος μιλάει για άλλα, ή ρωτάει πώς παίζεται, δεν βλέπει τίποτα. Όποιος πει πρώτος για μπλόκο, κλειστό δρόμο, κίνηση ή κόσμο σε πιάτσα από όπου μόλις πέρασε, παίρνει αντί γι' αυτό ένα ολόκληρο αστέρι, το πολύ ένα στα 10 λεπτά και για πιάτσα στα 30, και οι συνάδελφοι το βλέπουν στον χάρτη. Η AI βαθμολογεί κάθε γραμμή από 0 ως 1, και μετράει από {ENOUGH.toLocaleString('el')}.{!w.moderate && ' Δουλεύει μόνο όσο ο έλεγχος είναι ενεργός.'}</p>
          <Only><form action={thank}><input type="hidden" name="to" value={w.thanks === 'on' ? 'off' : 'on'} /><button className={w.thanks === 'on' ? 'plain' : 'go'}>{w.thanks === 'on' ? 'Απενεργοποίηση' : 'Ενεργοποίηση'}</button></form></Only>
          {days.length > 0 && <div className="wide table"><table>
            <thead><tr><th>Ημέρα</th><th className="n">Γραμμές</th><th className="n">Σαν ταρίφες</th><th className="n">Ευχαριστώ</th><th className="n">Αναφορές</th><th className="n">Οδηγοί</th><th className="n">Λάθος</th><th className="n">Χάθηκαν</th></tr></thead>
            <tbody>{days.map((d) => <tr key={d.day}><td style={{ whiteSpace: 'nowrap' }}>{dayName(d.day)}</td>{[d.lines, d.role, d.sent, d.told, d.drivers, d.wrong, d.missed].map((n, i) => <td key={i} className="n">{n1(n)}</td>)}</tr>)}</tbody>
          </table></div>}
        </section>
      </div>
    </>
  );
}
