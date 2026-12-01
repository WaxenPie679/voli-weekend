import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  rigaStato, testoQuandoComprare, weekendDaMostrare, piuEconomico, scegliTratta, giorniSeguiti, destinazioni,
  priceDomain, curvePaths, stepPoints, upcomingDepartures, scale, cittaMeta, nomeTratta,
} from '../../sito/statico/js/storico-logica.js';

const ADESSO = new Date('2026-12-01T10:00:00Z');

// ---------- Riga di stato ----------

test('rigaStato: giorni raccolti e ora di Roma dell\'ultimo aggiornamento', () => {
  const bacino = { giorni: 20, generato: '2026-12-01T06:16:57.058Z' };
  assert.equal(rigaStato(bacino, ADESSO), 'Dati raccolti da 20 giorni · aggiornato alle 07:16');
  assert.equal(rigaStato({ giorni: 1, generato: '2026-12-01T06:16:57Z' }, ADESSO), 'Dati raccolti da 1 giorno · aggiornato alle 07:16');
  assert.equal(rigaStato({ giorni: 20, generato: '2026-11-30T06:16:57Z' }, ADESSO), 'Dati raccolti da 20 giorni · aggiornato ieri alle 07:16');
  assert.equal(rigaStato({ giorni: 20, generato: '2026-11-27T06:16:57Z' }, ADESSO), 'Dati raccolti da 20 giorni · aggiornato il 27 nov alle 07:16');
  assert.equal(rigaStato({ giorni: 20, generato: null }, ADESSO), 'Dati raccolti da 20 giorni');
});

// ---------- Quando comprare ----------

test('testoQuandoComprare: le frasi del consiglio, riferite alla tratta', () => {
  assert.equal(testoQuandoComprare({ rise: 4, motivo: null }, 60), 'Di solito il prezzo sale da circa 4 settimane prima della partenza: conviene comprare prima.');
  assert.equal(testoQuandoComprare({ rise: 1, motivo: null }, 60), 'Di solito il prezzo sale da circa 1 settimana prima della partenza: conviene comprare prima.');
  assert.equal(testoQuandoComprare({ rise: null, motivo: 'pochi-giorni' }, 20), 'Ancora pochi dati per dire quando conviene comprare: ne mancano circa 8 giorni.');
  assert.equal(testoQuandoComprare({ rise: null, motivo: 'pochi-giorni' }, 27), 'Ancora pochi dati per dire quando conviene comprare: ne manca circa 1 giorno.');
  assert.equal(testoQuandoComprare({ rise: null, motivo: null }, 10), 'Ancora pochi dati per dire quando conviene comprare: ne mancano circa 18 giorni.');
  assert.equal(testoQuandoComprare({ rise: null, motivo: 'nessuna-salita' }, 40), 'Nessuna salita chiara finora.');
  assert.equal(testoQuandoComprare({ rise: null, motivo: 'poche-settimane' }, 40), 'Nessuna salita chiara finora.');
  assert.equal(testoQuandoComprare({ rise: null, motivo: 'minimo-ora' }, 40), 'Di solito non sale prima della partenza.');
  assert.equal(testoQuandoComprare({ rise: null, motivo: null }, 40), 'Nessuna salita chiara finora.');
});

// ---------- Quando partire ----------

const volo = (w, p, extra = {}) => ({ k: `bri-stn-${w}-${p}`, o: 'BRI', d: 'STN', w, p, va: [`${w}T19:00`, `${w}T21:00`], ri: ['2099-01-01T10:00', '2099-01-01T12:00'], ...extra });
// Venerdì dal 4/12/2026 al 26/11/2027.
const venerdi = Array.from({ length: 52 }, (_, i) => new Date(Date.UTC(2026, 11, 4) + i * 7 * 86400e3).toISOString().slice(0, 10));
const tutti = [
  ...venerdi.map((w, i) => volo(w, 50 + (i % 7))),
  ...venerdi.map((w, i) => volo(w, 40 + (i % 5), { tipo: 'lungo', k: `lungo-${w}` })),
];

test('weekendDaMostrare in Gratis: solo weekend entro 3 mesi da adesso, solo Weekend', () => {
  const settimane = weekendDaMostrare(tutti, { profilo: 'gratis', tipo: 'lungo', adesso: ADESSO });
  assert.ok(settimane.length >= 12 && settimane.length <= 14, `${settimane.length} weekend`);
  assert.equal(settimane[0].w, '2026-12-04');
  assert.ok(settimane.every(s => s.w <= '2027-03-01'), 'niente oltre 3 mesi');
  for (const s of settimane) {
    assert.ok(s.voli.every(v => (v.tipo ?? 'weekend') === 'weekend'), 'in Gratis solo Weekend');
    assert.equal(s.piuBasso, Math.min(...s.voli.map(v => v.p)));
  }
});

test('weekendDaMostrare in Premium: fino a 12 mesi, e con tipo lungo solo i lunghi', () => {
  const settimane = weekendDaMostrare(tutti, { profilo: 'premium', tipo: 'weekend', adesso: ADESSO });
  assert.ok(settimane.length > 40 && settimane.length <= 53, `${settimane.length} weekend`);
  assert.ok(settimane.some(s => s.w > '2027-06-01'), 'oltre 3 mesi');
  assert.ok(settimane.every(s => s.w <= '2027-12-01'), 'niente oltre 12 mesi');
  const lunghi = weekendDaMostrare(tutti, { profilo: 'premium', tipo: 'lungo', adesso: ADESSO });
  assert.ok(lunghi.length > 40);
  assert.ok(lunghi.every(s => s.voli.every(v => v.tipo === 'lungo')));
});

test('weekendDaMostrare: i weekend senza voli restano, vuoti; i voli sono in ordine di prezzo', () => {
  const pochi = [volo('2026-12-11', 80), volo('2026-12-11', 60)];
  const settimane = weekendDaMostrare(pochi, { profilo: 'gratis', adesso: ADESSO });
  assert.equal(settimane[0].w, '2026-12-04');
  assert.deepEqual(settimane[0].voli, []);
  assert.equal(settimane[0].piuBasso, null);
  assert.deepEqual(settimane[1].voli.map(v => v.p), [60, 80]);
  assert.equal(settimane[1].piuBasso, 60);
});

test('weekendDaMostrare: di sabato il weekend in corso c\'è ancora', () => {
  const sabato = new Date('2026-12-05T10:00:00Z');
  assert.equal(weekendDaMostrare([], { profilo: 'gratis', adesso: sabato })[0].w, '2026-12-04');
  const lunedi = new Date('2026-12-07T10:00:00Z');
  assert.equal(weekendDaMostrare([], { profilo: 'gratis', adesso: lunedi })[0].w, '2026-12-11');
});

test('piuEconomico: il weekend col prezzo più basso, a parità il primo; null senza voli', () => {
  assert.deepEqual(piuEconomico([{ w: '2026-12-04', piuBasso: null }, { w: '2026-12-11', piuBasso: 60 }, { w: '2026-12-18', piuBasso: 45 }, { w: '2026-12-25', piuBasso: 45 }]), { w: '2026-12-18', p: 45 });
  assert.equal(piuEconomico([{ w: '2026-12-04', piuBasso: null }]), null);
  assert.equal(piuEconomico([]), null);
});

// ---------- Scelta della tratta ----------

const indice = {
  generato: '2026-12-01T06:16:57Z',
  bacini: [
    { slug: 'puglia', nome: 'Puglia', pronto: true, giorni: 20, tratte: [
      { o: 'BRI', d: 'STN', citta: 'Londra' }, { o: 'STN', d: 'BRI', citta: 'Londra' }, { o: 'BRI', d: 'BUD', citta: 'Budapest' }, { o: 'BDS', d: 'BGY', citta: 'Bergamo' },
    ] },
    { slug: 'roma', nome: 'Roma', pronto: false, giorni: null, tratte: [] },
  ],
};
const aeroporti = { puglia: ['BRI', 'BDS'], roma: ['FCO', 'CIA'] };

test('scegliTratta: dall\'indirizzo, altrimenti la prima tratta del bacino', () => {
  assert.deepEqual(scegliTratta(indice, aeroporti, '?da=BRI&a=STN'), { bacino: 'puglia', casa: 'BRI', meta: 'STN', ritorno: false });
  assert.deepEqual(scegliTratta(indice, aeroporti, '?da=STN&a=BRI'), { bacino: 'puglia', casa: 'BRI', meta: 'STN', ritorno: true });
  assert.deepEqual(scegliTratta(indice, aeroporti, '?da=bri&a=stn&dir=ritorno'), { bacino: 'puglia', casa: 'BRI', meta: 'STN', ritorno: true });
  // Senza indirizzo: la prima tratta del primo bacino pronto, in ordine alfabetico di città.
  assert.deepEqual(scegliTratta(indice, aeroporti, ''), { bacino: 'puglia', casa: 'BRI', meta: 'BUD', ritorno: false });
  // Solo la partenza: la sua prima meta.
  assert.deepEqual(scegliTratta(indice, aeroporti, '?da=BDS'), { bacino: 'puglia', casa: 'BDS', meta: 'BGY', ritorno: false });
  // Una meta che non c'è: la prima di quell'aeroporto, e nonSeguita per dirlo.
  assert.deepEqual(scegliTratta(indice, aeroporti, '?da=BRI&a=XXX'), { bacino: 'puglia', casa: 'BRI', meta: 'BUD', ritorno: false, nonSeguita: true });
  // Bacino non pronto: si sceglie lui, senza meta.
  assert.deepEqual(scegliTratta(indice, aeroporti, '?da=FCO&a=STN'), { bacino: 'roma', casa: 'FCO', meta: null, ritorno: false });
});

test('scegliTratta: una tratta seguita solo al ritorno si apre col ritorno; un aeroporto senza tratte non ha meta', () => {
  const soloRitorno = { bacini: [{ slug: 'puglia', pronto: true, tratte: [{ o: 'BRI', d: 'BUD', citta: 'Budapest' }, { o: 'CRL', d: 'BRI', citta: 'Bruxelles' }] }] };
  assert.deepEqual(destinazioni(soloRitorno, 'BRI').map(m => m.d), ['CRL', 'BUD'], 'in ordine di città: Bruxelles, Budapest');
  assert.deepEqual(scegliTratta(soloRitorno, aeroporti, '?da=BRI&a=CRL'), { bacino: 'puglia', casa: 'BRI', meta: 'CRL', ritorno: true });
  assert.deepEqual(scegliTratta(soloRitorno, aeroporti, '?da=CRL&a=BRI'), { bacino: 'puglia', casa: 'BRI', meta: 'CRL', ritorno: true });
  assert.deepEqual(scegliTratta(soloRitorno, aeroporti, '?da=BRI&a=BUD&dir=ritorno'), { bacino: 'puglia', casa: 'BRI', meta: 'BUD', ritorno: false });
  // BDS è in un bacino pronto ma non ha tratte: niente meta (la pagina dice che da lì non seguiamo niente).
  assert.deepEqual(scegliTratta(soloRitorno, aeroporti, '?da=BDS'), { bacino: 'puglia', casa: 'BDS', meta: null, ritorno: false });
  assert.deepEqual(scegliTratta(soloRitorno, aeroporti, '?da=BDS&a=STN'), { bacino: 'puglia', casa: 'BDS', meta: null, ritorno: false, nonSeguita: true });
});

test('giorniSeguiti: i giorni da quando un volo ha il primo prezzo', () => {
  assert.equal(giorniSeguiti([['2026-11-12', 'prezzo', 30], ['2026-11-14', 'prezzo', 32]], '2026-12-01'), 20);
  assert.equal(giorniSeguiti([['2026-12-01', 'prezzo', 30]], '2026-12-01'), 1);
  assert.equal(giorniSeguiti([], '2026-12-01'), 0);
});

// ---------- Dalla pagina storico della webapp (web/storico-view.js) ----------

test('scale lineare, e con un solo valore a metà', () => {
  const s = scale(0, 10, 100, 200);
  assert.equal(s(0), 100);
  assert.equal(s(5), 150);
  assert.equal(scale(0, 10, 200, 100)(2), 180);
  assert.equal(scale(5, 5, 100, 200)(7), 150);
});

test('priceDomain', () => {
  assert.deepEqual(priceDomain([32, 61]), [30, 70]);
  assert.deepEqual(priceDomain([50]), [40, 60]);
  assert.deepEqual(priceDomain([3, 8]), [0, 20]);
  assert.deepEqual(priceDomain([]), [0, 20]);
});

test('curvePaths', () => {
  assert.deepEqual(curvePaths([], x => x, y => y), { line: '', band: '' });
  const r = curvePaths([[0, 50, 40, 60, 9], [1, 55, 45, 70, 9]], x => x * 10, y => y);
  assert.equal(r.line, 'M0,50L10,55');
  assert.equal(r.band, 'M0,60L10,70L10,45L0,40Z');
});

test('stepPoints', () => {
  assert.deepEqual(stepPoints([['2026-11-12', 'prezzo', 30]], '2026-11-12'), [['2026-11-12', 30]]);
  assert.deepEqual(
    stepPoints([['2026-11-12', 'prezzo', 30], ['2026-11-14', 'esaurito', null]], '2026-11-15'),
    [['2026-11-12', 30], ['2026-11-13', 30], ['2026-11-14', null], ['2026-11-15', null]],
  );
  assert.deepEqual(stepPoints([], '2026-11-15'), []);
});

test('upcomingDepartures', () => {
  const voli = [
    ['2026-11-10', [['2026-11-01', 'prezzo', 20]]],
    ['2026-11-20', [['2026-11-12', 'esaurito', null]]],
    ['2026-11-18', [['2026-11-12', 'prezzo', 30]]],
    ['2026-11-12', [['2026-11-12', 'prezzo', 25]]],
  ];
  assert.deepEqual(upcomingDepartures(voli, '2026-11-12'), ['2026-11-12', '2026-11-18']);
});

test('destinazioni: tra due bacini la meta ha il nome del suo aeroporto, non la città del file', () => {
  // I riepiloghi di FCO-BRI e BRI-FCO portano `citta` = il lato fuori dalla Puglia: per Roma direbbe «Bari».
  const incrociate = { bacini: [
    { slug: 'puglia', pronto: true, tratte: [{ o: 'BRI', d: 'FCO', citta: 'Roma' }, { o: 'FCO', d: 'BRI', citta: 'Roma' }, { o: 'BDS', d: 'MXP', citta: 'Milano' }] },
    { slug: 'roma', pronto: true, tratte: [{ o: 'FCO', d: 'BRI', citta: 'Roma' }, { o: 'BRI', d: 'FCO', citta: 'Roma' }] },
    { slug: 'milano-bergamo', pronto: true, tratte: [{ o: 'MXP', d: 'BDS', citta: 'Brindisi' }, { o: 'BGY', d: 'BRI', citta: 'Bari' }] },
  ] };
  assert.deepEqual(destinazioni(incrociate, 'FCO'), [{ d: 'BRI', citta: 'Bari' }]);
  assert.deepEqual(destinazioni(incrociate, 'BRI'), [{ d: 'BGY', citta: 'Bergamo' }, { d: 'FCO', citta: 'Roma' }]);
  assert.deepEqual(destinazioni(incrociate, 'MXP'), [{ d: 'BDS', citta: 'Brindisi' }]);
  assert.deepEqual(destinazioni(incrociate, 'BDS'), [{ d: 'MXP', citta: 'Milano' }]);
  assert.equal(cittaMeta('BRI', 'Roma'), 'Bari');
  assert.equal(cittaMeta('STN', 'Londra'), 'Londra');
  assert.equal(nomeTratta('FCO', cittaMeta('BRI', 'Roma')), 'Roma → Bari');
  assert.equal(nomeTratta('BRI', cittaMeta('FCO', 'Roma'), true), 'Roma → Bari');
});
