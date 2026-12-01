// Dati dello storico prezzi (riepiloghi notturni) e dei voli Premium (premium*.json) per il sito. Solo Node.
import { join } from 'node:path';
import { chiaveVolo, oraDiRoma } from './statico/js/formati.js';
import { BACINI, DATI_URL, RIEPILOGO_URL, PREZZO_MAX, AEROPORTI_NOMI } from './config.js';
import { cittaPulita, leggi, minutiTra } from './dati.js';
import { urlCompagnia } from './statico/js/premium-dati.js';

const ORA_MS = 3600e3;
const GIORNO_MS = 24 * ORA_MS;
// I file Premium si fanno una volta per notte: oltre 36 ore vuol dire che è saltata almeno una notte.
const PREMIUM_VECCHIO_ORE = 36;
// Quanti file di tratta si scaricano insieme.
const INSIEME = 8;

// Riepiloghi e file Premium scrivono la compagnia in codice; sul sito va il nome, come nei voli di direct*.json.
// Anche le chiavi dei consigli usano il nome, così si cercano con `volo.cia`.
const NOMI_COMPAGNIE = { ryanair: 'Ryanair', wizz: 'Wizz Air' };
const nomeCompagnia = codice => NOMI_COMPAGNIE[codice] ?? codice;
// Un file notturno malformato non deve fermare la build: una compagnia che non è un oggetto si salta.
const oggetto = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const compagnieValide = f => Object.entries(f?.airlines ?? {}).filter(([, a]) => oggetto(a));

const AEROPORTI_AMMESSI = new Set(Object.keys(AEROPORTI_NOMI));
const rami = () => BACINI.flatMap(b => b.riepiloghi);
const nomiPremium = () => BACINI.flatMap(b => b.premium);

async function aGruppi(elementi, fai) {
  const esiti = new Array(elementi.length);
  let prossimo = 0;
  const lavora = async () => {
    while (prossimo < elementi.length) {
      const i = prossimo++;
      esiti[i] = await fai(elementi[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(INSIEME, elementi.length) }, lavora));
  return esiti;
}

// Una riga dell'indice serve solo con due codici IATA: diventano percorsi di file e URL.
const IATA = /^[A-Z]{3}$/;
const rigaValida = t => IATA.test(t?.from) && IATA.test(t?.to);
const righe = index => (Array.isArray(index?.routes) ? index.routes.filter(rigaValida) : []);

async function scaricaRamo(ramo, aeroporti, cartella) {
  const dove = file => (cartella ? join(cartella, ramo, file) : `${RIEPILOGO_URL}${ramo}/${file}`);
  const index = await leggi(dove('index.json'), Boolean(cartella));
  if (!Array.isArray(index?.routes)) return null;
  // Le tratte con un aeroporto del bacino a un capo o all'altro: serve anche la direzione del ritorno.
  const chiavi = [...new Set(righe(index).filter(r => aeroporti.includes(r.from) || aeroporti.includes(r.to)).map(r => `${r.from}-${r.to}`))];
  const file = await aGruppi(chiavi, k => leggi(dove(`${k}.json`), Boolean(cartella)));
  return { index, tratte: Object.fromEntries(chiavi.map((k, i) => [k, file[i]])) };
}

// Scarica (o legge da `cartella`: `<cartella>/<branch>/…` e `<cartella>/<premium>`) riepiloghi e file Premium.
// Un branch senza index.json, un file mancante o illeggibile valgono null.
export async function scaricaStorico({ cartella } = {}) {
  const riepiloghi = {};
  for (const b of BACINI) {
    const letti = await Promise.all(b.riepiloghi.map(r => scaricaRamo(r, b.aeroporti, cartella)));
    b.riepiloghi.forEach((r, i) => (riepiloghi[r] = letti[i]));
  }
  const nomi = nomiPremium();
  const letti = await Promise.all(nomi.map(n => leggi(cartella ? join(cartella, n) : DATI_URL + n, Boolean(cartella))));
  return { riepiloghi, premium: Object.fromEntries(nomi.map((n, i) => [n, letti[i]])) };
}

const andataRitornoValida = x => oggetto(x) && Array.isArray(x.relativa);

// Ogni file di tratta una volta sola. La stessa tratta può stare in due branch (FCO-BRI è il ritorno per la
// Puglia e l'andata per Roma): sono gli stessi voli, vince il file con più giorni raccolti, poi l'ordine dei branch.
export function tratteUniche(riepiloghi) {
  const uniche = new Map();
  for (const r of rami()) {
    for (const [k, f] of Object.entries(riepiloghi?.[r]?.tratte ?? {})) {
      // La chiave diventa un nome di file: solo due codici IATA.
      if (!oggetto(f?.airlines) || !/^[A-Z]{3}-[A-Z]{3}$/.test(k)) continue;
      const prima = uniche.get(k);
      const vince = !prima || (f.daysCollected ?? 0) > (prima.daysCollected ?? 0) ? f : prima;
      const altra = vince === f ? prima : f;
      // `andataRitorno` esiste solo nel branch dove O è di casa: se la copia tenuta non ce l'ha, si prende dall'altra (senza toccare gli originali).
      uniche.set(k, !andataRitornoValida(vince.andataRitorno) && andataRitornoValida(altra?.andataRitorno) ? { ...vince, andataRitorno: altra.andataRitorno } : vince);
    }
  }
  return uniche;
}

const NON_PRONTO = { pronto: false, giorni: null, primoGiorno: null, ultimoGiorno: null, affidabilita: null, tratte: [] };

function trattePer(bacino, riepiloghi, uniche) {
  const tratte = new Map();
  for (const r of bacino.riepiloghi) {
    for (const t of righe(riepiloghi[r].index)) {
      const k = `${t.from}-${t.to}`;
      if (!(bacino.aeroporti.includes(t.from) || bacino.aeroporti.includes(t.to)) || !uniche.has(k)) continue;
      const compagnie = Array.isArray(t.airlines) ? t.airlines : [];
      const prima = tratte.get(k);
      if (prima) prima.compagnie = [...new Set([...prima.compagnie, ...compagnie])].sort();
      else tratte.set(k, { o: t.from, d: t.to, citta: typeof t.city === 'string' ? t.city : '', paese: t.country ?? '', compagnie: [...compagnie] });
    }
  }
  return [...tratte.values()].sort((a, b) => a.o.localeCompare(b.o) || a.citta.localeCompare(b.citta) || a.d.localeCompare(b.d));
}

// Bacini → tratte, giorni raccolti, affidabilità. Un bacino è pronto solo se ci sono tutti i suoi branch;
// con due branch (Milano e Bergamo) giorni, date e affidabilità sono quelli del branch con meno giorni.
export function indiceStorico(riepiloghi) {
  const uniche = tratteUniche(riepiloghi);
  const generati = rami().map(r => riepiloghi?.[r]?.index?.generatedAt).filter(Boolean).sort();
  const bacini = BACINI.map(b => {
    const suoi = b.riepiloghi.map(r => riepiloghi?.[r]);
    if (!suoi.every(r => r?.index)) return { slug: b.slug, nome: b.nome, ...NON_PRONTO };
    const minimo = suoi.reduce((a, r) => (r.index.daysCollected < a.index.daysCollected ? r : a)).index;
    return {
      slug: b.slug,
      nome: b.nome,
      pronto: true,
      giorni: minimo.daysCollected,
      primoGiorno: minimo.firstDay,
      ultimoGiorno: minimo.lastDay,
      affidabilita: minimo.reliability,
      tratte: trattePer(b, riepiloghi, uniche),
    };
  });
  return { generato: generati.at(-1) ?? null, bacini };
}

// Il file di una tratta per la pagina /storico/: gli stessi dati del riepilogo, coi nomi del sito.
const righeValide = r => (Array.isArray(r) ? r.filter(x => Array.isArray(x) && x.length === 5 && x.every(Number.isFinite)) : []);
const consiglio = (a, rise, motivo) =>
  oggetto(a) && Number.isFinite(a.settimaneUtili) ? { rise: rise ?? null, motivo: motivo ?? null, settimaneUtili: a.settimaneUtili } : null;

export function trattaStorico(f) {
  const ar = f.andataRitorno;
  return {
    o: f.from,
    d: f.to,
    citta: f.city,
    giorni: f.daysCollected,
    affidabilita: f.reliability,
    ultimoGiorno: f.lastDay,
    compagnie: Object.fromEntries(
      compagnieValide(f).map(([cia, a]) => [
        cia,
        {
          curva: a.curve ?? [], rise: a.rise ?? null,
          motivo: a.motivo ?? null,
          voli: a.flights ?? [],
          // Senza il campo (file di prima della raccolta nuova) resta null: la pagina dice che il grafico arriva stanotte. [] è una curva vuota.
          relativa: Array.isArray(a.relativa) ? righeValide(a.relativa) : null,
          consiglioRelativo: consiglio(a, a.riseRelativa, a.motivoRelativa),
        },
      ]),
    ),
    andataRitorno: oggetto(ar) && Array.isArray(ar.relativa) ? { relativa: righeValide(ar.relativa), ...consiglio(ar, ar.rise, ar.motivo) } : null,
  };
}

// Il consiglio «quando comprare» per i biglietti Premium: tratta (con la direzione) e compagnia → rise e motivo.
export function consigliPremium(riepiloghi) {
  const consigli = {};
  for (const f of tratteUniche(riepiloghi).values()) {
    for (const [cia, a] of compagnieValide(f)) {
      consigli[`${f.from}-${f.to}|${nomeCompagnia(cia)}`] = { rise: a.rise ?? null, motivo: a.motivo ?? null, giorni: f.daysCollected };
    }
  }
  return consigli;
}

const giornoDopo = data => new Date(Date.parse(data + 'T00:00:00Z') + GIORNO_MS).toISOString().slice(0, 10);

// `date` + `"HH:MM-HH:MM"` → [partenza, arrivo] in ora locale; se l'arrivo ha l'ora minore, è il giorno dopo.
function orari({ date, time }) {
  const m = /^(\d{2}:\d{2})-(\d{2}:\d{2})$/.exec(time ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '') || !m) throw new Error('orario malformato');
  return [`${date}T${m[1]}`, `${m[2] < m[1] ? giornoDopo(date) : date}T${m[2]}`];
}

function aVoloPremium(e) {
  const va = orari(e.out);
  const ri = orari(e.back);
  return {
    k: chiaveVolo({ o: e.origin, d: e.destination.code, va, ri }),
    o: e.origin,
    d: e.destination.code,
    citta: cittaPulita(e.destination.code, e.destination.city),
    paese: e.destination.country,
    va,
    ri,
    cia: nomeCompagnia(e.out.airline),
    p: Math.ceil(e.price),
    url: e.out.bookingUrl,
    w: e.weekend,
    visto: e.out.seenOn,
    resta: minutiTra(va[1], ri[0]),
    tipo: e.kind,
    fonte: 'notte',
  };
}

// I voli dei file Premium nella forma di voli.json, più `tipo` (weekend | lungo) e `fonte: 'notte'`.
// Fuori: i file più vecchi di 36 ore, i voli troppo cari o già partiti, e i weekend già fra i voli orari.
export function voliPremium(premiumFiles, { adesso, voliOrari = [] }) {
  const ora = adesso.getTime();
  const oraRoma = oraDiRoma(adesso);
  const chiaviOrarie = new Set(voliOrari.map(v => v.k));
  const voli = [];
  for (const f of Object.values(premiumFiles ?? {})) {
    const t = Date.parse(f?.generatedAt);
    if (!Number.isFinite(t) || ora - t > PREMIUM_VECCHIO_ORE * ORA_MS) continue;
    for (const e of Array.isArray(f.entries) ? f.entries : []) {
      // Come riduci per i voli orari: solo i nostri aeroporti di partenza.
      if (!AEROPORTI_AMMESSI.has(e?.origin)) continue;
      let v;
      try {
        v = aVoloPremium(e);
        if (!Number.isFinite(v.p) || !Number.isFinite(v.resta)) throw new Error('voce incompleta');
      } catch {
        continue;
      }
      if (v.p > PREZZO_MAX) continue;
      if (v.va[0] <= oraRoma) continue; // già partito
      if (v.tipo === 'weekend' && chiaviOrarie.has(v.k)) continue;
      voli.push(v);
    }
  }
  return voli.sort((a, b) => a.p - b.p || a.va[0].localeCompare(b.va[0]));
}

// Il volo come va in premium.json: senza `k` (si rifà con chiaveVolo) e senza `url` quando
// urlCompagnia lo rifà uguale. Nel browser espandiPremium li rimette.
export function compattaVolo({ k, url, ...resto }) {
  return url === urlCompagnia(resto.cia, resto.o, resto.d, resto.va[0].slice(0, 10)) ? resto : { ...resto, url };
}
