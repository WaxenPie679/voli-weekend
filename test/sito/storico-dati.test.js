import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { scaricaStorico, indiceStorico, trattaStorico, consigliPremium, voliPremium, tratteUniche } from '../../sito/storico-dati.js';
import { chiaveVolo } from '../../sito/statico/js/formati.js';

const CARTELLA = fileURLToPath(new URL('./fixtures/storico/', import.meta.url));
const leggi = p => JSON.parse(readFileSync(new URL('./fixtures/storico/' + p, import.meta.url), 'utf8'));
const premium = leggi('premium.json');
const ADESSO = new Date(Date.parse(premium.generatedAt) + 6 * 3600e3);

const ramo = (dir, tratte) => ({ index: leggi(`${dir}/index.json`), tratte: Object.fromEntries(tratte.map(t => [t, leggi(`${dir}/${t}.json`)])) });
const riepiloghi = () => ({
  summary: ramo('summary', ['BRI-STN', 'STN-BRI']),
  'summary-milano': null,
  'summary-bergamo': null,
  'summary-roma': ramo('summary-roma', ['FCO-BRI']),
});

test('scaricaStorico legge dalla cartella i riepiloghi del bacino e i premium; quelli mancanti valgono null', async () => {
  const { riepiloghi: r, premium: p } = await scaricaStorico({ cartella: CARTELLA });
  assert.deepEqual(Object.keys(r.summary.tratte).sort(), ['BRI-STN', 'STN-BRI']);
  assert.equal(r.summary.index.daysCollected, 20);
  assert.deepEqual(Object.keys(r['summary-roma'].tratte), ['FCO-BRI']);
  assert.equal(r['summary-milano'], null);
  assert.equal(r['summary-bergamo'], null);
  assert.equal(p['premium.json'].entries.length, 2);
  assert.equal(p['premium-roma.json'], null);
});

test('voliPremium converte il weekend lungo BRI→FCO del 12/12 nella forma dei voli del sito', () => {
  const voli = voliPremium({ 'premium.json': premium }, { adesso: ADESSO, voliOrari: [] });
  const v = voli.find(x => x.tipo === 'lungo');
  assert.equal(v.va[0], '2026-12-12T17:55');
  assert.deepEqual(v.va, ['2026-12-12T17:55', '2026-12-12T19:05']);
  assert.deepEqual(v.ri, ['2026-12-14T05:55', '2026-12-14T07:05']);
  assert.equal(v.p, 30);
  assert.equal(v.tipo, 'lungo');
  assert.equal(v.fonte, 'notte');
  assert.equal(v.o, 'BRI');
  assert.equal(v.d, 'FCO');
  assert.equal(v.citta, 'Roma');
  assert.equal(v.paese, 'Italia');
  assert.equal(v.cia, 'Ryanair');
  assert.equal(v.w, '2026-12-11');
  assert.equal(v.visto, '2026-12-01');
  assert.match(v.url, /dateOut=2026-12-12/);
  assert.equal(v.k, chiaveVolo(v));
  assert.equal(v.resta, 34 * 60 + 50);
});

test('un weekend con la stessa chiave di un volo orario non compare; il lungo resta', () => {
  const senza = voliPremium({ 'premium.json': premium }, { adesso: ADESSO, voliOrari: [] });
  const wk = senza.find(x => x.tipo === 'weekend');
  assert.ok(wk);
  const con = voliPremium({ 'premium.json': premium }, { adesso: ADESSO, voliOrari: [{ k: wk.k }] });
  assert.equal(con.filter(x => x.tipo === 'weekend').length, 0);
  assert.equal(con.filter(x => x.tipo === 'lungo').length, 1);
});

test("un arrivo dopo mezzanotte cade il giorno dopo", () => {
  const f = structuredClone(premium);
  f.entries[1].out.time = '23:30-01:10';
  const v = voliPremium({ 'premium.json': f }, { adesso: ADESSO, voliOrari: [] }).find(x => x.tipo === 'weekend');
  assert.deepEqual(v.va, ['2027-03-05T23:30', '2027-03-06T01:10']);
});

test('un file vecchio di 40 ore non dà voli; fuori i voli troppo cari e quelli già partiti', () => {
  assert.equal(voliPremium({ 'premium.json': premium }, { adesso: new Date(Date.parse(premium.generatedAt) + 40 * 3600e3), voliOrari: [] }).length, 0);
  assert.equal(voliPremium({ 'premium.json': null }, { adesso: ADESSO, voliOrari: [] }).length, 0);
  const f = structuredClone(premium);
  f.entries[1].price = 401;
  assert.deepEqual(voliPremium({ 'premium.json': f }, { adesso: ADESSO, voliOrari: [] }).map(v => v.tipo), ['lungo']);
  const dopo = { ...premium, generatedAt: '2026-12-12T06:00:00Z' };
  assert.deepEqual(voliPremium({ 'premium.json': dopo }, { adesso: new Date('2026-12-12T17:00:00Z'), voliOrari: [] }).map(v => v.tipo), ['weekend']);
});

test('indiceStorico: senza summary-roma il bacino roma non è pronto, la Puglia sì con le tratte in entrambe le direzioni', () => {
  const r = riepiloghi();
  r['summary-roma'] = null;
  const i = indiceStorico(r);
  const puglia = i.bacini.find(b => b.slug === 'puglia');
  const roma = i.bacini.find(b => b.slug === 'roma');
  assert.equal(i.generato, r.summary.index.generatedAt);
  assert.equal(roma.pronto, false);
  assert.equal(puglia.pronto, true);
  assert.equal(puglia.nome, 'Puglia');
  assert.equal(puglia.giorni, 20);
  assert.equal(puglia.primoGiorno, '2026-11-12');
  assert.equal(puglia.ultimoGiorno, '2026-12-01');
  assert.equal(puglia.affidabilita, 'prima');
  assert.deepEqual(puglia.tratte.map(t => `${t.o}-${t.d}`).sort(), ['BRI-STN', 'STN-BRI']);
  assert.deepEqual(puglia.tratte.find(t => t.o === 'BRI'), { o: 'BRI', d: 'STN', citta: 'Londra', paese: 'Regno Unito', compagnie: ['ryanair'] });
});

test('indiceStorico: milano-bergamo prende il più basso dei due rami', () => {
  const r = riepiloghi();
  const indice = (giorni, primo, aeroporto) => ({
    index: { generatedAt: '2026-12-08T06:00:00Z', firstDay: primo, lastDay: '2026-12-08', daysCollected: giorni, reliability: 'prima', routes: [{ from: aeroporto, to: 'BRI', city: 'Bari', country: 'Italia', airlines: ['ryanair'] }] },
    tratte: { [`${aeroporto}-BRI`]: { from: aeroporto, to: 'BRI', city: 'Bari', country: 'Italia', lastDay: '2026-12-08', daysCollected: giorni, reliability: 'prima', airlines: {} } },
  });
  r['summary-milano'] = indice(7, '2026-12-02', 'MXP');
  r['summary-bergamo'] = indice(6, '2026-12-03', 'BGY');
  const mb = indiceStorico(r).bacini.find(b => b.slug === 'milano-bergamo');
  assert.equal(mb.pronto, true);
  assert.equal(mb.giorni, 6);
  assert.equal(mb.primoGiorno, '2026-12-03');
  assert.deepEqual(mb.tratte.map(t => t.o).sort(), ['BGY', 'MXP']);
  r['summary-bergamo'] = null;
  assert.equal(indiceStorico(r).bacini.find(b => b.slug === 'milano-bergamo').pronto, false);
});

test('trattaStorico riduce il file della tratta', () => {
  const f = leggi('summary/BRI-STN.json');
  const t = trattaStorico(f);
  assert.deepEqual(Object.keys(t), ['o', 'd', 'citta', 'giorni', 'affidabilita', 'ultimoGiorno', 'compagnie', 'andataRitorno']);
  assert.equal(t.o, 'BRI');
  assert.equal(t.giorni, 20);
  const c = t.compagnie.ryanair;
  assert.deepEqual(Object.keys(c), ['curva', 'rise', 'motivo', 'voli', 'relativa', 'consiglioRelativo']);
  assert.deepEqual(c.curva, f.airlines.ryanair.curve);
  assert.deepEqual(c.voli, f.airlines.ryanair.flights);
  assert.equal(c.motivo, 'pochi-giorni');
});

test('consigliPremium dà rise, motivo e giorni per tratta e compagnia', () => {
  const c = consigliPremium(riepiloghi());
  assert.deepEqual(c['BRI-STN|Ryanair'], { rise: null, motivo: 'pochi-giorni', giorni: 20 });
  assert.ok(c['STN-BRI|Ryanair']);
  assert.equal(c['FCO-BRI|Ryanair'].giorni, 3);
});

test('la stessa tratta in due rami: vince quella con più giorni raccolti', () => {
  const r = riepiloghi();
  const daPuglia = { ...leggi('summary-roma/FCO-BRI.json'), daysCollected: 20, city: 'Roma' };
  r.summary.tratte['FCO-BRI'] = daPuglia;
  r.summary.index.routes.push({ from: 'FCO', to: 'BRI', city: 'Roma', country: 'Italia', airlines: ['ryanair'] });
  assert.equal(tratteUniche(r).get('FCO-BRI').daysCollected, 20);
  assert.equal(consigliPremium(r)['FCO-BRI|Ryanair'].giorni, 20);
  const i = indiceStorico(r);
  assert.equal(i.bacini.find(b => b.slug === 'roma').tratte[0].citta, 'Bari');
  assert.ok(i.bacini.find(b => b.slug === 'puglia').tratte.some(t => t.o === 'FCO' && t.citta === 'Roma'));
});

test('una tratta malformata nell\'indice si salta, senza fermare nulla', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync, cpSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { tmpdir } = await import('node:os');
  const r = riepiloghi();
  const buona = r.summary.index.routes.find(t => t.from === 'BRI');
  delete buona.city;
  delete buona.airlines;
  r.summary.index.routes.push(null, { from: 'BRI', to: '../x', city: 3, airlines: 'ryanair' }, { to: 'BRI' });
  const puglia = indiceStorico(r).bacini.find(b => b.slug === 'puglia');
  assert.deepEqual(puglia.tratte.find(t => t.o === 'BRI'), { o: 'BRI', d: 'STN', citta: '', paese: 'Regno Unito', compagnie: [] });
  assert.equal(puglia.tratte.length, 2);
  const dir = mkdtempSync(join(tmpdir(), 'dovai-storico-'));
  cpSync(CARTELLA, dir, { recursive: true });
  writeFileSync(join(dir, 'summary/index.json'), JSON.stringify(r.summary.index));
  mkdirSync(join(dir, 'x'));
  const letti = await scaricaStorico({ cartella: dir });
  assert.deepEqual(Object.keys(letti.riepiloghi.summary.tratte).sort(), ['BRI-STN', 'STN-BRI']);
});

// ---------- File malformati: non fermano la build ----------

test('un file di tratta con una compagnia null non fa cadere trattaStorico né consigliPremium', () => {
  const r = riepiloghi();
  const rotto = structuredClone(r.summary.tratte['BRI-STN']);
  rotto.airlines = { ryanair: null, wizz: { curve: [], rise: 3, motivo: null, flights: [] } };
  r.summary.tratte['BRI-STN'] = rotto;
  assert.deepEqual(Object.keys(trattaStorico(rotto).compagnie), ['wizz']);
  const c = consigliPremium(r);
  assert.equal(c['BRI-STN|Ryanair'], undefined);
  assert.equal(c['BRI-STN|Wizz Air'].rise, 3);
});

test('tratteUniche scarta i file con airlines non oggetto (null, lista, testo)', () => {
  for (const airlines of [null, [], 'x', 5]) {
    const r = riepiloghi();
    r.summary.tratte['BRI-STN'] = { ...r.summary.tratte['BRI-STN'], airlines };
    assert.ok(!tratteUniche(r).has('BRI-STN'), JSON.stringify(airlines));
    assert.ok(tratteUniche(r).has('STN-BRI'));
  }
});

test('voliPremium con entries che non è una lista dà nessun volo, senza errori', () => {
  for (const entries of [{ a: 1 }, 'x', null, 7]) {
    assert.deepEqual(voliPremium({ 'premium.json': { ...premium, entries } }, { adesso: ADESSO, voliOrari: [] }), []);
  }
});

test('voliPremium tiene solo gli aeroporti di partenza noti: LIN resta fuori', () => {
  const f = structuredClone(premium);
  f.entries.push({ ...structuredClone(f.entries[0]), origin: 'LIN' });
  f.entries.push(null);
  const voli = voliPremium({ 'premium.json': f }, { adesso: ADESSO, voliOrari: [] });
  assert.ok(voli.length >= 1);
  assert.ok(voli.every(v => v.o !== 'LIN'));
  assert.equal(voli.length, voliPremium({ 'premium.json': premium }, { adesso: ADESSO, voliOrari: [] }).length);
});

const conRelativa = () => ({
  ...leggi('summary/BRI-STN.json'),
  airlines: {
    ryanair: {
      ...leggi('summary/BRI-STN.json').airlines.ryanair,
      relativa: [[0, 0, 0, 0, 6], [1, -0.1, -0.2, 0, 6]],
      riseRelativa: 3,
      motivoRelativa: null,
      settimaneUtili: 9,
    },
  },
  andataRitorno: { relativa: [[0, 0, 0, 0, 4]], rise: null, motivo: 'minimo-ora', settimaneUtili: 2 },
});

test('trattaStorico: porta relativa e consiglioRelativo', () => {
  const t = trattaStorico(conRelativa());
  const c = t.compagnie.ryanair;
  assert.deepEqual(c.relativa, [[0, 0, 0, 0, 6], [1, -0.1, -0.2, 0, 6]]);
  assert.deepEqual(c.consiglioRelativo, { rise: 3, motivo: null, settimaneUtili: 9 });
  assert.deepEqual(t.andataRitorno, { relativa: [[0, 0, 0, 0, 4]], rise: null, motivo: 'minimo-ora', settimaneUtili: 2 });
});

test('trattaStorico: senza i campi nuovi → relativa null (manca), consiglioRelativo null, andataRitorno null', () => {
  const t = trattaStorico(leggi('summary/BRI-STN.json'));
  assert.equal(t.compagnie.ryanair.relativa, null);
  assert.equal(t.compagnie.ryanair.consiglioRelativo, null);
  assert.equal(t.andataRitorno, null);
});

test('trattaStorico: relativa [] nel file resta [] (curva vuota), senza il campo è null', () => {
  const f = conRelativa();
  f.airlines.ryanair.relativa = [];
  assert.deepEqual(trattaStorico(f).compagnie.ryanair.relativa, []);
  delete f.airlines.ryanair.relativa;
  assert.equal(trattaStorico(f).compagnie.ryanair.relativa, null);
});

test('trattaStorico: righe relativa malformate saltate', () => {
  const f = conRelativa();
  f.airlines.ryanair.relativa = [[0, 0, 0, 0, 6], 'x', null, [1, NaN, 0, 0, 3], [1, 0, 0, 0], [2, 0, 0, 0, 3, 9], [3, '1', 0, 0, 3], [4, 0.1, 0, 0.2, 5]];
  f.andataRitorno.relativa = [[0, 0, 0, 0, 4], [1, Infinity, 0, 0, 4]];
  const t = trattaStorico(f);
  assert.deepEqual(t.compagnie.ryanair.relativa, [[0, 0, 0, 0, 6], [4, 0.1, 0, 0.2, 5]]);
  assert.deepEqual(t.andataRitorno.relativa, [[0, 0, 0, 0, 4]]);
});

test('trattaStorico: andataRitorno non oggetto o relativa non lista → mancante', () => {
  for (const ar of ['x', [], 5]) assert.equal(trattaStorico({ ...conRelativa(), andataRitorno: ar }).andataRitorno, null);
  const f = conRelativa();
  f.airlines.ryanair.relativa = 'no';
  f.airlines.ryanair.settimaneUtili = 'x';
  const c = trattaStorico(f).compagnie.ryanair;
  assert.equal(c.relativa, null);
  assert.equal(c.consiglioRelativo, null);
});

test("tratteUniche: andataRitorno preso dalla copia che ce l'ha anche se l'altra ha più giorni", () => {
  const r = riepiloghi();
  const roma = { ...leggi('summary-roma/FCO-BRI.json'), daysCollected: 7, andataRitorno: { relativa: [[0, 0, 0, 0, 4]], rise: null, motivo: null, settimaneUtili: 1 } };
  const puglia = { ...leggi('summary-roma/FCO-BRI.json'), daysCollected: 20 };
  delete puglia.andataRitorno;
  r.summary.tratte['FCO-BRI'] = puglia;
  r['summary-roma'].tratte['FCO-BRI'] = roma;
  r.summary.index.routes.push({ from: 'FCO', to: 'BRI', city: 'Roma', country: 'Italia', airlines: ['ryanair'] });
  const u = tratteUniche(r).get('FCO-BRI');
  assert.equal(u.daysCollected, 20);
  assert.deepEqual(u.andataRitorno, roma.andataRitorno);
  assert.equal(puglia.andataRitorno, undefined);
});
