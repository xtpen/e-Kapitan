/*
 * How Kap finds the knowledge entries that answer a question (Chapter 3, "AI Citizen Assistant").
 *
 *  1. Every entry and the question are turned into words. Taglish words are mapped to one English
 *     word ("magkano", "bayad" and "price" all become "fee"), so a question in Tagalog finds an entry
 *     written in English.
 *  2. Each word is weighted with TF-IDF: w(t, d) = tf(t, d) × log(N / df(t)). Words that appear in
 *     every entry ("barangay") count for nothing; rare words ("indigency") count a lot.
 *  3. The question is compared with every entry by cosine similarity, and the best k entries are kept.
 *
 * Nothing here calls the AI model, so it also works offline and is the same every time.
 */

export interface Doc {
  id: string;
  title: string;
  /** Text to search. Words in the title and keywords count three times. */
  body: string;
  keywords?: string[];
}

export interface Hit<D extends Doc = Doc> {
  doc: D;
  score: number;
}

/** Below this, the question is treated as outside what Kap knows (initial value, tuned with test questions). */
export const THRESHOLD = 0.2;
/** How many entries are passed on to the AI model at most. */
export const TOP_K = 3;

/* ---------- Words ---------- */

/** Words that carry no meaning for finding an entry, in English and Tagalog. */
const STOP = new Set([
  // English
  'the', 'a', 'an', 'of', 'for', 'to', 'and', 'or', 'is', 'are', 'am', 'was', 'be', 'do', 'does', 'did', 'i', 'me', 'my', 'you',
  'your', 'it', 'its', 'this', 'that', 'how', 'what', 'when', 'where', 'who', 'which', 'can', 'could', 'will', 'would', 'should',
  'in', 'on', 'at', 'by', 'with', 'from', 'about', 'there', 'any', 'get', 'have', 'has', 'if', 'so', 'just', 'please', 'pls', 'po',
  'want', 'like', 'also', 'up',
  // Tagalog
  'ang', 'ng', 'nang', 'sa', 'na', 'ba', 'mga', 'ko', 'ako', 'ka', 'kayo', 'kami', 'tayo', 'siya', 'niya', 'nila', 'namin', 'natin',
  'ninyo', 'nyo', 'mo', 'ito', 'iyan', 'yan', 'yun', 'yung', 'iyon', 'dito', 'diyan', 'doon', 'paano', 'pano', 'ano', 'saan', 'kailan',
  'sino', 'alin', 'bakit', 'may', 'meron', 'mayroon', 'wala', 'pwede', 'puwede', 'pede', 'gusto', 'naman', 'lang', 'lamang', 'din',
  'rin', 'pa', 'ay', 'si', 'ni', 'kay', 'para', 'kung', 'kasi', 'eh', 'e', 'nga', 'opo', 'oo', 'hindi', 'di', 'at', 'o', 'mag',
  'nag', 'pag', 'ipa', 'magpa', 'nagpa', 'akin', 'ating', 'kanila', 'sana', 'talaga', 'ganun', 'ganon',
]);

/**
 * Taglish and English words mapped to one shared word, so different ways of asking meet.
 * Keep the right-hand words in English: the entries are written in English.
 */
const SAME: Record<string, string[]> = {
  fee: ['fee', 'fees', 'magkano', 'presyo', 'price', 'bayad', 'babayaran', 'bayaran', 'singil', 'halaga', 'cost', 'charge', 'much', 'pera', 'piso', 'peso'],
  requirement: ['requirement', 'requirements', 'require', 'required', 'kailangan', 'kelangan', 'dalhin', 'dadalhin', 'dala', 'need', 'needed', 'needs', 'bring', 'rekisito'],
  free: ['free', 'libre', 'waived', 'exempt'],
  processing: ['processing', 'tagal', 'katagal', 'matagal', 'gaano', 'long', 'days', 'araw', 'ilang'],
  hour: ['hour', 'hours', 'oras', 'open', 'bukas', 'schedule', 'iskedyul', 'sched'],
  pickup: ['pickup', 'pick', 'claim', 'kuha', 'kukunin', 'kunin', 'makuha', 'kuhanin', 'release'],
  closed: ['closed', 'sarado', 'close'],
  certificate: ['certificate', 'certification', 'cert', 'sertipiko', 'katibayan', 'certify'],
  clearance: ['clearance', 'clearances', 'klirens'],
  employment: ['employment', 'trabaho', 'job', 'work', 'magtrabaho', 'hiring', 'employer'],
  jobseeker: ['jobseeker', 'jobseekers', 'naghahanap'],
  indigency: ['indigency', 'indigent', 'mahirap', 'mahihirap', 'ayuda', 'poor'],
  assistance: ['assistance', 'tulong', 'financial', 'medical', 'hospital', 'ospital', 'gamot'],
  residency: ['residency', 'residente', 'tirahan', 'nakatira', 'address', 'tumira'],
  business: ['business', 'negosyo', 'tindahan', 'store', 'sari', 'shop', 'permit'],
  moral: ['moral', 'ugali', 'mabuting', 'conduct', 'character'],
  report: ['report', 'complaint', 'complain', 'reklamo', 'sumbong', 'incident', 'blotter', 'problem', 'problema', 'reportan'],
  noise: ['noise', 'ingay', 'maingay', 'videoke', 'karaoke'],
  garbage: ['garbage', 'basura', 'trash', 'waste'],
  flood: ['flood', 'flooding', 'baha', 'bumabaha', 'drainage', 'kanal'],
  streetlight: ['streetlight', 'streetlights', 'ilaw', 'poste'],
  neighbor: ['neighbor', 'neighbour', 'kapitbahay'],
  dispute: ['dispute', 'away', 'awayan', 'gulo', 'lupon'],
  court: ['court', 'korte', 'covered', 'gym'],
  basketball: ['basketball', 'basketbol', 'volleyball', 'liga'],
  book: ['book', 'booking', 'reserve', 'reservation', 'reserba', 'rent', 'renta', 'upa'],
  queue: ['queue', 'pila', 'line', 'appointment', 'visit', 'bisita'],
  print: ['print', 'printing', 'imprenta', 'xerox', 'photocopy', 'kopya', 'printer'],
  fake: ['fake', 'peke', 'forged'],
  real: ['real', 'totoo', 'legit', 'authentic', 'tunay', 'genuine'],
  verify: ['verify', 'verification', 'check', 'tingnan', 'qr', 'code'],
  track: ['track', 'tracking', 'status', 'nasaan', 'asan', 'follow'],
  lost: ['lost', 'nawala', 'nawawala', 'forgot', 'nakalimutan'],
  photo: ['photo', 'picture', 'pic', 'litrato', 'larawan', 'retrato'],
  cedula: ['cedula', 'ctc'],
  id: ['id', 'ids', 'identification', 'philsys'],
};

const CANON = new Map<string, string>();
for (const [canon, all] of Object.entries(SAME)) for (const w of all) CANON.set(w, canon);

/** Tagalog verb prefixes, longest first: "magpaprint" → "print", "magreklamo" → "reklamo". */
const PREFIXES = ['magpapa', 'nagpapa', 'pinapa', 'magpa', 'nagpa', 'ipapa', 'pina', 'ipa', 'mag', 'nag', 'pag', 'maka', 'naka', 'um', 'ma', 'na', 'i'];

/** One word in its shared form, or the word itself if it's not in the list. */
export function normalizeWord(word: string): string {
  const w = word.toLowerCase();
  const direct = CANON.get(w);
  if (direct) return direct;
  for (const p of PREFIXES) {
    if (!w.startsWith(p) || w.length - p.length < 3) continue;
    let rest = w.slice(p.length);
    if (CANON.has(rest)) return CANON.get(rest)!;
    // Repeated first syllable: "babayaran" → "bayaran", "pa-print" already split by the tokenizer.
    if (rest.length > 4 && rest.slice(0, 2) === rest.slice(2, 4)) rest = rest.slice(2);
    if (CANON.has(rest)) return CANON.get(rest)!;
  }
  if (w.length > 4 && w.slice(0, 2) === w.slice(2, 4) && CANON.has(w.slice(2))) return CANON.get(w.slice(2))!;
  // English plurals: "clearances" → "clearance". "business" keeps its "ss".
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return CANON.get(w.slice(0, -1)) ?? w.slice(0, -1);
  return w;
}

/** The meaningful words of a text, in their shared form. */
export function terms(text: string): string[] {
  const raw = text.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').match(/[a-z0-9]+/g) ?? [];
  return raw.filter(w => !STOP.has(w)).map(normalizeWord).filter(w => w.length > 1 && !STOP.has(w));
}

/* ---------- TF-IDF and cosine similarity ---------- */

type Vector = Map<string, number>;

const counts = (words: string[]): Vector => {
  const tf: Vector = new Map();
  for (const w of words) tf.set(w, (tf.get(w) ?? 0) + 1);
  return tf;
};

const norm = (v: Vector) => Math.sqrt([...v.values()].reduce((s, x) => s + x * x, 0));

export interface Index<D extends Doc = Doc> {
  docs: D[];
  idf: Map<string, number>;
  vectors: Vector[];
  norms: number[];
}

export function buildIndex<D extends Doc>(docs: D[]): Index<D> {
  const termLists = docs.map(d => {
    const boosted = [d.title, ...(d.keywords ?? [])].join(' ');
    const t = terms(boosted);
    return [...t, ...t, ...t, ...terms(d.body)]; // title and keywords count three times
  });
  const N = docs.length;
  const df = new Map<string, number>();
  for (const list of termLists) for (const w of new Set(list)) df.set(w, (df.get(w) ?? 0) + 1);
  const idf = new Map<string, number>();
  for (const [w, n] of df) idf.set(w, Math.log(N / n));

  const vectors = termLists.map(list => {
    const v: Vector = new Map();
    for (const [w, tf] of counts(list)) {
      const weight = tf * (idf.get(w) ?? 0);
      if (weight > 0) v.set(w, weight);
    }
    return v;
  });
  return { docs, idf, vectors, norms: vectors.map(norm) };
}

/** Every entry with its cosine similarity to the question, best first. Entries scoring 0 are left out. */
export function rank<D extends Doc>(index: Index<D>, question: string): Hit<D>[] {
  const q: Vector = new Map();
  for (const [w, tf] of counts(terms(question))) {
    const weight = tf * (index.idf.get(w) ?? 0);
    if (weight > 0) q.set(w, weight);
  }
  const qNorm = norm(q);
  if (qNorm === 0) return [];

  const hits: Hit<D>[] = [];
  index.vectors.forEach((v, i) => {
    if (!index.norms[i]) return;
    let dot = 0;
    for (const [w, x] of q) dot += x * (v.get(w) ?? 0);
    if (dot > 0) hits.push({ doc: index.docs[i], score: dot / (qNorm * index.norms[i]) });
  });
  return hits.sort((a, b) => b.score - a.score);
}

/**
 * The entries to answer from: the top k, but only those close to the best one, so a weak
 * third match isn't shown as a source. Empty when even the best is below the threshold.
 */
export function retrieve<D extends Doc>(index: Index<D>, question: string, k = TOP_K, threshold = THRESHOLD): Hit<D>[] {
  const hits = rank(index, question);
  if (!hits.length || hits[0].score < threshold) return [];
  return hits.slice(0, k).filter(h => h.score >= hits[0].score / 2);
}
