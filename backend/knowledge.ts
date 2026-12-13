/*
 * What Kap (the chatbot) knows:
 *  - the services and the Chatbot Knowledge answers staff keep in the admin screens (Supabase),
 *  - the court's time slots and closed dates (Supabase),
 *  - short guides to the app's own features (APP_GUIDES below, worded like the app's screens),
 *  - the hall hours and a list of papers other offices issue.
 * Nothing about fees or requirements is written here, so the chatbot always says what the app says.
 * For each question, retrieval.ts picks the few entries that match (TF-IDF), and only those go to the AI model.
 */

import { buildIndex, retrieve, type Doc, type Hit, type Index } from './retrieval.js';

export const BARANGAY = 'Sto. Angel';
export const CITY = 'San Pablo City';
export const PROVINCE = 'Laguna';

/** Only facts the app already shows residents elsewhere (Ask Kap's offline reply, pick-up screens). */
const HOURS = { en: 'weekdays, 8:00 AM to 5:00 PM', fil: 'weekdays, 8:00 AM hanggang 5:00 PM' };
const PICKUP = { en: 'weekdays, 1:00 PM to 4:00 PM', fil: 'weekdays, 1:00 PM hanggang 4:00 PM' };

export interface Service {
  id: string;
  title: string;
  category: string;
  description: string;
  fee: number;
  isFreeForEligible: boolean;
  eligibleCriteria: string;
  processingTime: string;
  requirements: string[];
}

export interface Answer {
  category: string;
  question: string;
  answer: string;
  keywords: string[];
}

export interface Knowledge {
  services: Service[];
  answers: Answer[];
  /** Court time slots, e.g. "4:00 PM to 6:00 PM", in order. */
  courtSlots: string[];
  /** Upcoming dates the court is closed. */
  courtClosures: { date: string; reason: string }[];
  /** Recent barangay announcements (urgent first). */
  announcements?: { title: string; date: string; category: string; isUrgent: boolean; content: string }[];
  /** Active barangay officials. */
  officials?: { name: string; position: string; committee: string }[];
}

const EMPTY: Knowledge = { services: [], answers: [], courtSlots: [], courtClosures: [], announcements: [], officials: [] };

/* ---------- Guides to the app's own features ---------- */

type Lang = 'en' | 'fil';
interface Guide {
  topic: string;
  /** Matched against the question; a keyword also matches inside a longer word ("magreklamo"). */
  keywords: string[];
  text: (k: Knowledge, lang: Lang) => string;
}

const courtTimes = (k: Knowledge, lang: Lang) => {
  const lines: string[] = [];
  if (k.courtSlots.length) lines.push('', lang === 'fil' ? '**Mga oras na pwedeng i-book:**' : '**Times you can book:**', ...k.courtSlots.map(s => `• ${s}`));
  if (k.courtClosures.length)
    lines.push('', lang === 'fil' ? '**Sarado ang court sa:**' : '**The court is closed on:**', ...k.courtClosures.map(c => `• ${longDate(c.date)} (${c.reason})`));
  return lines;
};

const APP_GUIDES: Guide[] = [
  {
    topic: 'Booking the barangay court',
    keywords: ['court', 'korte', 'basketball', 'basketbol', 'volleyball', 'liga', 'reserve', 'reservation', 'reserba', 'book', 'booking', 'gym', 'covered'],
    text: (k, lang) =>
      (lang === 'fil'
        ? [
            '**Pag-book ng court**',
            '1. Pumunta sa **Services → Book the court**.',
            '2. Pumili ng araw (hanggang 60 araw mula ngayon) at oras.',
            '3. Isulat kung para saan, halimbawa "Basketball practice".',
            '4. Makakakuha kayo ng tracking number (nagsisimula sa **CRT**). Sasabihan namin kayo kapag approved na.',
            '',
            'Pwedeng mag-book kahit weekend, basta hindi sarado ang court. Makikita sa calendar kung aling araw at oras ang bakante pa.',
            'Kailangan po ng account para mag-book.',
          ]
        : [
            '**Booking the court**',
            '1. Go to **Services → Book the court**.',
            '2. Pick a day (up to 60 days ahead) and a time.',
            '3. Say what it is for, like "Basketball practice".',
            "4. You get a tracking number (it starts with **CRT**). We'll tell you when it's approved.",
            '',
            "You can book any day, weekends included, unless the court is closed. The calendar shows which days and times are still free.",
            'You need an account to book.',
          ]
      )
        .concat(courtTimes(k, lang))
        .join('\n'),
  },
  {
    topic: 'Reporting a problem or complaint',
    keywords: ['report', 'complaint', 'complain', 'reklamo', 'noise', 'ingay', 'maingay', 'garbage', 'basura', 'flood', 'baha', 'streetlight', 'ilaw', 'neighbor', 'kapitbahay', 'away', 'blotter', 'incident', 'sumbong', 'lupon'],
    text: (_k, lang) =>
      (lang === 'fil'
        ? [
            '**Pag-report ng problema**',
            '1. Pumunta sa **Services → Report a problem**.',
            '2. Piliin kung anong klase ng problema, ilagay ang petsa, lugar, at kung ano ang nangyari.',
            '3. Pwede kayong maglakip ng litrato (JPG, PNG o PDF, hanggang 5 MB).',
            '4. Makakakuha kayo ng tracking number. Isulat ito o i-screenshot.',
            '',
            'Pwede pong mag-report kahit walang account, at pwede ring hindi ilagay ang pangalan ninyo.',
          ]
        : [
            '**Reporting a problem**',
            '1. Go to **Services → Report a problem**.',
            '2. Choose the kind of problem, then enter the date, the place and what happened.',
            '3. You can add photos (JPG, PNG or PDF, up to 5 MB).',
            '4. You get a tracking number. Write it down or take a screenshot.',
            '',
            "You can report without an account, and you can leave out your name.",
          ]
      ).join('\n'),
  },
  {
    topic: 'Tracking a request or report',
    keywords: ['track', 'tracking', 'status', 'reference', 'nasaan', 'asan', 'lost', 'nawala', 'request', 'requests'],
    text: (_k, lang) =>
      (lang === 'fil'
        ? [
            '**Pag-check ng request o report**',
            '• **May account:** buksan ang **Requests** tab. Nandoon lahat ng hiningi ninyo.',
            '• **Walang account:** buksan ang **Track** tab at i-type ang tracking number (nagsisimula sa REQ, INC, PRT, CRT o APT, gaya ng REQ-2026-0819).',
            '',
            'Nawala ang tracking number? Pumunta po sa barangay hall na may valid ID. Matutulungan kayo ng staff.',
          ]
        : [
            '**Checking a request or report**',
            '• **With an account:** open the **Requests** tab. Everything you asked for is there.',
            '• **Without an account:** open the **Track** tab and type your tracking number (it starts with REQ, INC, PRT, CRT or APT, like REQ-2026-0819).',
            '',
            'Lost your tracking number? Visit the barangay hall with a valid ID. Staff can look it up.',
          ]
      ).join('\n'),
  },
  {
    topic: 'Booking a visit to the barangay hall',
    keywords: ['appointment', 'visit', 'pila', 'line', 'queue', 'iskedyul', 'mediation', 'desk'],
    text: (_k, lang) =>
      lang === 'fil'
        ? `**Pagbisita sa barangay hall**\nPara hindi na pumila, pumunta sa **Services → Visit the hall**, pumili ng weekday at oras. Kailangan po ng account.\n\nBukas ang hall ${HOURS.fil}.`
        : `**Visiting the barangay hall**\nTo skip the line, go to **Services → Visit the hall** and pick a weekday and time. You need an account.\n\nThe hall is open ${HOURS.en}.`,
  },
  {
    topic: 'Free printing',
    keywords: ['print', 'printing', 'imprenta', 'xerox', 'photocopy', 'kopya', 'ipaprint', 'magpaprint'],
    text: (_k, lang) =>
      lang === 'fil'
        ? `**Libreng printing**\n1. Pumunta sa **Services → Printing**.\n2. I-upload ang PDF o Word file (hanggang 10 MB), at ilagay ang bilang ng pages at kopya.\n3. Kunin sa barangay hall, ${PICKUP.fil}.\n\nKailangan po ng account.`
        : `**Free printing**\n1. Go to **Services → Printing**.\n2. Upload a PDF or Word file (up to 10 MB) and enter the pages and copies.\n3. Pick it up at the barangay hall, ${PICKUP.en}.\n\nYou need an account.`,
  },
  {
    topic: 'Checking if a barangay document is real',
    keywords: ['verify', 'fake', 'peke', 'real', 'totoo', 'legit', 'qr', 'authentic'],
    text: (_k, lang) =>
      lang === 'fil'
        ? '**Pag-check kung totoo ang dokumento**\nPumunta sa **Services → Check a document** at ilagay ang code na nasa papel. Hindi po kailangan ng account.'
        : '**Checking if a document is real**\nGo to **Services → Check a document** and enter the code on the paper. No account needed.',
  },
];

/* ---------- Loading from Supabase ---------- */

/**
 * Uses the same public (anon) key as the website, so the chatbot can only read what a guest
 * can. Short cache so staff edits show up quickly.
 */
const CACHE_MS = 60_000;
let cache: { at: number; data: Knowledge } | null = null;
let inflight: Promise<Knowledge> | null = null;

export const supabaseConfigured = () => Boolean(supabaseUrl() && supabaseKey());
const supabaseUrl = () => (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
const supabaseKey = () => process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';

async function readTable<T>(table: string, query: string): Promise<T[]> {
  const res = await fetch(`${supabaseUrl()}/rest/v1/${table}?${query}`, {
    headers: { apikey: supabaseKey(), Authorization: `Bearer ${supabaseKey()}` },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Supabase ${table}: ${res.status} ${await res.text()}`);
  return res.json() as Promise<T[]>;
}

type ServiceRow = {
  id: string; title: string; category: string; description: string; fee: string | number;
  is_free_for_eligible: boolean; eligible_criteria: string; processing_time: string; requirements: string[] | null;
};
type AnswerRow = { category: string; question: string; answer: string; keywords: string[] | null };

/** Today in the Philippines, as YYYY-MM-DD. */
const todayPH = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
const longDate = (iso: string) =>
  new Date(`${iso}T00:00:00+08:00`).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'long',
    day: 'numeric',
    timeZone: 'Asia/Manila',
  });

export async function loadKnowledge(): Promise<Knowledge> {
  if (!supabaseConfigured()) return EMPTY;
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.data;
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const [services, answers, slots, closures, announcements, officials] = await Promise.all([
        readTable<ServiceRow>('services', 'select=id,title,category,description,fee,is_free_for_eligible,eligible_criteria,processing_time,requirements&order=title'),
        readTable<AnswerRow>('knowledge_base', 'select=category,question,answer,keywords&order=category'),
        readTable<{ label: string }>('court_slots', 'select=label&order=sort_order'),
        readTable<{ date: string; reason: string }>('court_closures', `select=date,reason&date=gte.${todayPH()}&order=date&limit=10`),
        readTable<{ title: string; date: string; category: string; is_urgent: boolean; content: string }>(
          'announcements',
          'select=title,date,category,is_urgent,content&order=is_urgent.desc,date.desc&limit=8',
        ).catch(() => []),
        readTable<{ name: string; position: string; committee: string }>(
          'officials',
          'select=name,position,committee&status=eq.Active%20(Incumbent)&order=name&limit=20',
        ).catch(() => []),
      ]);
      const data: Knowledge = {
        services: services.map(s => ({
          id: s.id,
          title: s.title,
          category: s.category,
          description: s.description,
          fee: Number(s.fee),
          isFreeForEligible: s.is_free_for_eligible,
          eligibleCriteria: s.eligible_criteria,
          processingTime: s.processing_time,
          requirements: s.requirements ?? [],
        })),
        answers: answers.map(a => ({ ...a, keywords: a.keywords ?? [] })),
        courtSlots: slots.map(s => s.label),
        courtClosures: closures,
        announcements: announcements.map(a => ({
          title: a.title,
          date: a.date,
          category: a.category,
          isUrgent: Boolean(a.is_urgent),
          content: a.content.slice(0, 280),
        })),
        officials,
      };
      cache = { at: Date.now(), data };
      return data;
    } catch (err) {
      console.warn('Could not load the chatbot knowledge from Supabase:', err instanceof Error ? err.message : err);
      return cache?.data ?? EMPTY; // last good copy if we have one
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

/* ---------- The entries Kap searches ---------- */

const peso = (n: number) => `₱${n.toFixed(2)}`;

export const feeText = (s: Service) =>
  s.fee === 0 ? 'Free' : `${peso(s.fee)}${s.isFreeForEligible && s.eligibleCriteria ? ` (${/^free\b/i.test(s.eligibleCriteria) ? s.eligibleCriteria : `free for ${s.eligibleCriteria}`})` : ''}`;

/**
 * One thing Kap knows: a staff answer, a document, an app guide, the hall hours, or the list of
 * services other offices handle. `prompt` is what the AI model sees; `reply` is what Kap says
 * when it answers without the AI model.
 */
export interface Entry extends Doc {
  kind: 'answer' | 'service' | 'guide' | 'hours' | 'elsewhere' | 'announcement' | 'official';
  prompt: string;
  reply: (lang: Lang) => string;
}

const HOURS_ENTRY: Entry = {
  id: 'hours',
  kind: 'hours',
  title: 'Barangay hall hours and document pick-up',
  keywords: ['hours', 'open', 'closed', 'schedule', 'pickup', 'claim'],
  body: `The barangay hall is open ${HOURS.en}. Documents are picked up at the barangay hall, ${PICKUP.en}.`,
  prompt: `Barangay hall hours: ${HOURS.en}. Document pick-up at the barangay hall: ${PICKUP.en}.`,
  reply: lang =>
    lang === 'fil'
      ? `• Bukas ang barangay hall ${HOURS.fil}.\n• Pagkuha ng dokumento: ${PICKUP.fil}.`
      : `• The barangay hall is open ${HOURS.en}.\n• Document pick-up: ${PICKUP.en}.`,
};

/**
 * Papers residents often ask the barangay for but get from other offices, so Kap points them to the
 * right office instead of the hall. Each is its own entry so a one-word question ("passport") finds it.
 */
const ELSEWHERE: { paper: string; office: string; keywords: string[] }[] = [
  { paper: 'Passport', office: 'Department of Foreign Affairs (DFA)', keywords: ['passport', 'dfa'] },
  { paper: 'NBI clearance', office: 'National Bureau of Investigation (NBI)', keywords: ['nbi'] },
  { paper: 'Police clearance', office: 'Philippine National Police (PNP)', keywords: ['police', 'pnp', 'pulis'] },
  { paper: "Driver's license", office: 'Land Transportation Office (LTO)', keywords: ['driver', 'drivers', 'license', 'lisensya', 'lto'] },
  { paper: 'Birth, marriage or death certificate', office: 'Philippine Statistics Authority (PSA), or the City Civil Registrar', keywords: ['psa', 'nso', 'birth', 'marriage', 'death', 'kasal', 'civil', 'registrar'] },
  { paper: 'PhilHealth', office: 'PhilHealth', keywords: ['philhealth'] },
  { paper: 'SSS', office: 'Social Security System (SSS)', keywords: ['sss'] },
  { paper: 'Pag-IBIG', office: 'Pag-IBIG Fund', keywords: ['pagibig', 'ibig'] },
  { paper: "Voter's registration", office: 'Commission on Elections (COMELEC)', keywords: ['voter', 'voters', 'botante', 'comelec', 'register'] },
  { paper: "Mayor's permit", office: `City Hall of ${CITY} (Business Permits and Licensing Office)`, keywords: ['mayor', 'bplo', 'city'] },
];
const elsewhereEntries = (): Entry[] =>
  ELSEWHERE.map(({ paper, office, keywords }, i) => ({
    id: `elsewhere:${i}`,
    kind: 'elsewhere',
    title: paper === office ? paper : `${paper} (${office})`,
    keywords,
    body: `${paper} is not issued by the barangay. It is handled by ${office}.`,
    prompt: `${paper}: not issued by the barangay. Residents get it from the ${office}.`,
    reply: lang =>
      lang === 'fil'
        ? `Hindi po ibinibigay ng barangay ang **${paper}**. Sa **${office}** po ito kinukuha.`
        : `The barangay doesn't issue **${paper}**. You can get it from the **${office}**.`,
  }));

function serviceEntry(s: Service): Entry {
  const lines = [
    `${s.description}`,
    `Fee: ${feeText(s)}.`,
    `Processing time: ${s.processingTime}.`,
    s.requirements.length ? `Requirements: ${s.requirements.join('; ')}.` : '',
  ].filter(Boolean);
  return {
    id: `service:${s.id}`,
    kind: 'service',
    title: s.title,
    keywords: [s.category],
    body: lines.join(' '),
    prompt: `${s.title} (${s.category}), requested in the app under Services → Documents (needs an account).\n  ${lines.join('\n  ')}`,
    reply: lang =>
      [
        `**${s.title}**`,
        s.description,
        '',
        `**${lang === 'fil' ? 'Bayad' : 'Fee'}:** ${feeText(s)}`,
        `**${lang === 'fil' ? 'Gaano katagal' : 'Processing time'}:** ${s.processingTime}`,
        ...(s.requirements.length ? ['', `**${lang === 'fil' ? 'Dalhin' : 'Bring'}:**`, ...s.requirements.map(r => `• ${r}`)] : []),
        '',
        lang === 'fil' ? 'Pwede itong i-request sa **Services → Documents** sa app.' : 'You can request it under **Services → Documents** in the app.',
      ].join('\n'),
  };
}

/** Everything Kap can answer from. Built once per copy of the knowledge. */
export function entries(k: Knowledge): Entry[] {
  return [
    ...k.answers.map(
      (a, i): Entry => ({
        id: `answer:${i}`,
        kind: 'answer',
        title: a.question,
        keywords: [a.category, ...a.keywords],
        body: a.answer,
        prompt: `[Written by barangay staff] Q: ${a.question}\n  A: ${a.answer}`,
        reply: () => a.answer,
      }),
    ),
    ...k.services.map(serviceEntry),
    ...APP_GUIDES.map(
      (g, i): Entry => ({
        id: `guide:${i}`,
        kind: 'guide',
        title: g.topic,
        keywords: g.keywords,
        body: g.text(k, 'en'),
        prompt: `How to use the e-Kapitan app: ${g.topic}\n${g.text(k, 'en')}`,
        reply: lang => g.text(k, lang),
      }),
    ),
    HOURS_ENTRY,
    ...elsewhereEntries(),
    ...(k.announcements ?? []).map(
      (a, i): Entry => ({
        id: `announcement:${i}`,
        kind: 'announcement',
        title: a.title,
        keywords: ['announcement', 'advisory', 'balita', 'anunsyo', a.category],
        body: `${a.title} (${a.date}): ${a.content}`,
        prompt: `${a.isUrgent ? '[URGENT ANNOUNCEMENT] ' : '[Announcement] '}${a.title} (${a.date}, ${a.category}): ${a.content}`,
        reply: () => `**${a.title}** (${a.date})\n${a.content}`,
      }),
    ),
    ...(k.officials?.length
      ? [
          {
            id: 'officials:list',
            kind: 'official' as const,
            title: 'Current Barangay Officials',
            keywords: ['official', 'officials', 'captain', 'kapitan', 'punong', 'kagawad', 'secretary', 'treasurer', 'sk'],
            body: k.officials.map(o => `${o.name} ${o.position} ${o.committee}`).join(' '),
            prompt: `Current Barangay ${BARANGAY} Officials:\n` + k.officials.map(o => `- ${o.name} — ${o.position}${o.committee ? ` (${o.committee})` : ''}`).join('\n'),
            reply: (lang: Lang) =>
              [
                lang === 'fil' ? `**Mga Opisyal ng Barangay ${BARANGAY}:**` : `**Barangay ${BARANGAY} Officials:**`,
                ...k.officials!.map(o => `• **${o.name}** — ${o.position}`),
              ].join('\n'),
          },
        ]
      : []),
  ];
}

const indexes = new WeakMap<Knowledge, Index<Entry>>();
const indexFor = (k: Knowledge) => {
  let index = indexes.get(k);
  if (!index) indexes.set(k, (index = buildIndex(entries(k))));
  return index;
};

/**
 * The entries that answer the question, best first (empty when nothing is close enough).
 * A short follow-up like "how much is it?" matches every document equally, so when the best
 * matches are tied the previous question is added to make it clear what "it" is.
 */
export function findEntries(question: string, k: Knowledge, previousQuestion?: string): Hit<Entry>[] {
  const index = indexFor(k);
  const hits = retrieve(index, question);
  const unclear = !hits.length || (hits.length > 1 && hits[1].score >= hits[0].score * 0.98);
  if (unclear && previousQuestion) {
    const withContext = retrieve(index, `${previousQuestion} ${question}`);
    if (withContext.length) return withContext;
  }
  return hits;
}

/* ---------- Text for the AI model ---------- */

/** The rules plus only the entries that were found, never the whole knowledge base. */
export function promptFor(hits: Hit<Entry>[]): string {
  return `BARANGAY: Barangay ${BARANGAY}, ${CITY}, ${PROVINCE}.
- Barangay hall hours: ${HOURS.en}.
- Today's date: ${longDate(todayPH())}.

INFORMATION FOUND FOR THIS QUESTION (staff answers win if they disagree with anything else):
${hits.map((h, i) => `${i + 1}. ${h.doc.prompt}`).join('\n\n')}

RULES FOR THE ASSISTANT:
- You are "Kap", the friendly virtual assistant of Barangay ${BARANGAY}. Reply in the language asked for after the question.
- Answer ONLY from the information above. Never invent fees, requirements, phone numbers, names or schedules, and give no legal advice.
- If the information says another office issues a paper, tell the resident which office, and don't send them to the barangay hall for it.
- If the information above doesn't answer the question, say politely that you don't have that information yet, and that they can ask at the barangay hall (give the hours).
- You only give information. You do not approve requests, decide eligibility or make bookings. You can't see which court times are already taken: tell residents to check the calendar in Book the court.
- Don't start every reply with a greeting; the conversation is already going.
- Keep replies short. Use numbered steps or bullet points for steps and requirements. Use **bold** for key words; no other formatting.`;
}

/* ---------- Answers without the AI model ---------- */

const words = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** Common Tagalog words; one is enough to reply in Tagalog. */
const TAGALOG = new Set(['paano', 'saan', 'magkano', 'ano', 'ang', 'ng', 'sa', 'po', 'ba', 'kailan', 'pwede', 'puwede', 'ko', 'ako', 'yung', 'naman', 'kasi', 'lang', 'mag', 'may', 'wala', 'gusto', 'kailangan', 'dalhin', 'dadalhin', 'tsaka', 'saka', 'nasaan', 'asan', 'pano', 'kumusta', 'kamusta', 'salamat', 'opo', 'hindi']);
export const replyLanguage = (question: string): Lang => (words(question).some(w => TAGALOG.has(w)) ? 'fil' : 'en');

/** The best entry, written out in the resident's language. */
export const localReply = (hits: Hit<Entry>[], question: string): string => hits[0].doc.reply(replyLanguage(question));

const GREETINGS = new Set(['hi', 'hello', 'hey', 'kumusta', 'kamusta', 'musta', 'magandang', 'good', 'morning', 'afternoon', 'evening', 'umaga', 'hapon', 'gabi', 'po', 'thanks', 'thank', 'you', 'salamat', 'ok', 'okay', 'sige']);

/** "Hi", "salamat po", "okay": nothing to look up. */
export const isGreeting = (question: string) => {
  const w = words(question);
  return w.length > 0 && w.every(x => GREETINGS.has(x));
};

/**
 * Greetings, and questions nothing matched. The introduction is only for the first message;
 * after that Kap just says it doesn't know, in the resident's language.
 */
export function welcomeReply(question: string, firstMessage: boolean): string {
  const lang = replyLanguage(question);
  const greeting = isGreeting(question);
  const topics =
    lang === 'fil'
      ? ['• Mga dokumento, bayad at requirements', '• Pag-book ng court', '• Pag-report ng problema', '• Pag-track ng request', '• Oras ng barangay hall']
      : ['• Documents, fees and requirements', '• Booking the court', '• Reporting a problem', '• Tracking a request', '• Barangay hall hours'];

  if (greeting && firstMessage)
    return [
      lang === 'fil' ? `Hi po! Ako si **Kap**, ang virtual assistant ng Barangay ${BARANGAY}.` : `Hi! I'm **Kap**, the virtual assistant of Barangay ${BARANGAY}.`,
      '',
      lang === 'fil' ? 'Matutulungan ko kayo sa:' : 'I can help with:',
      ...topics,
      '',
      lang === 'fil' ? 'Ano po ang gusto ninyong malaman?' : 'What would you like to know?',
    ].join('\n');
  if (greeting) {
    const thanks = words(question).some(w => ['salamat', 'thanks', 'thank'].includes(w));
    if (lang === 'fil') return thanks ? 'Walang anuman po! May iba pa po ba kayong tanong?' : 'Ano pa po ang maitutulong ko?';
    return thanks ? "You're welcome! Anything else I can help with?" : 'What else can I help with?';
  }

  return [
    lang === 'fil'
      ? `Pasensya na po, wala pa akong sagot diyan. Pwede po kayong magtanong sa barangay hall, ${HOURS.fil}.`
      : `Sorry, I don't have an answer for that yet. You can ask at the barangay hall, ${HOURS.en}.`,
    '',
    lang === 'fil' ? 'Ito ang mga matutulungan ko:' : 'Here is what I can help with:',
    ...topics,
  ].join('\n');
}
