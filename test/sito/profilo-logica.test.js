import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leggiProfilo, daSalvare, consiglio, vistoNotte, filtraTipo } from '../../sito/statico/js/profilo-logica.js';

const ADESSO = new Date('2026-12-10T10:00:00Z');
const volo = (extra = {}) => ({
  o: 'BRI', d: 'STN', cia: 'Ryanair', va: ['2027-02-20T17:55', '2027-02-20T19:30'], ri: ['2027-02-22T20:00', '2027-02-22T23:00'], ...extra,
});
const solaAndata = c => ({ 'BRI-STN|Ryanair': c });

test('leggiProfilo: indirizzo, poi salvato, poi gratis', () => {
  assert.equal(leggiProfilo('?profilo=premium', 'gratis'), 'premium');
  assert.equal(leggiProfilo('?profilo=gratis', 'premium'), 'gratis');
  assert.equal(leggiProfilo('', 'premium'), 'premium');
  assert.equal(leggiProfilo('', null), 'gratis');
  assert.equal(leggiProfilo('?profilo=boh', null), 'gratis');
  assert.equal(leggiProfilo('?profilo=boh', 'premium'), 'premium');
});

test('daSalvare: il valore dell\'indirizzo, se valido', () => {
  assert.equal(daSalvare('?profilo=premium'), 'premium');
  assert.equal(daSalvare('?profilo=gratis'), 'gratis');
  assert.equal(daSalvare('?profilo=boh'), null);
  assert.equal(daSalvare(''), null);
});

test('consiglio: aspetta, compra, attesa, nessuno, assente', () => {
  assert.deepEqual(consiglio(volo(), solaAndata({ rise: 4, motivo: null, giorni: 90 }), ADESSO),
    { tipo: 'aspetta', testo: 'Puoi aspettare: di solito sale da circa 4 settimane prima' });
  assert.deepEqual(consiglio(volo(), solaAndata({ rise: 12, motivo: null, giorni: 90 }), ADESSO),
    { tipo: 'compra', testo: 'Compra: da qui di solito sale' });
  assert.deepEqual(consiglio(volo(), solaAndata({ rise: 10, motivo: null, giorni: 90 }), ADESSO).tipo, 'compra');
  assert.deepEqual(consiglio(volo(), solaAndata({ rise: null, motivo: 'pochi-giorni', giorni: 20 }), ADESSO),
    { tipo: 'attesa', testo: 'Il consiglio arriva tra circa 8 giorni' });
  assert.equal(consiglio(volo(), solaAndata({ rise: null, motivo: 'pochi-giorni', giorni: 40 }), ADESSO).testo, 'Il consiglio arriva tra circa 1 giorno');
  assert.deepEqual(consiglio(volo(), solaAndata({ rise: null, motivo: 'poche-settimane', giorni: 30 }), ADESSO),
    { tipo: 'nessuno', testo: 'Nessuna salita chiara finora' });
  assert.deepEqual(consiglio(volo(), solaAndata({ rise: null, motivo: 'nessuna-salita', giorni: 90 }), ADESSO),
    { tipo: 'nessuno', testo: 'Nessuna salita chiara finora' });
  assert.deepEqual(consiglio(volo(), solaAndata({ rise: null, motivo: 'minimo-ora', giorni: 90 }), ADESSO),
    { tipo: 'nessuno', testo: 'Di solito non sale prima della partenza' });
  assert.equal(consiglio(volo(), {}, ADESSO), null);
});

test('consiglio: andata e ritorno', () => {
  const ritorno = c => ({ 'STN-BRI|Ryanair': c });
  const aspetta = { rise: 4, motivo: null, giorni: 90 };
  const compra = { rise: 12, motivo: null, giorni: 90 };
  const nessuna = { rise: null, motivo: 'nessuna-salita', giorni: 90 };
  // solo il ritorno
  assert.equal(consiglio(volo(), ritorno(aspetta), ADESSO).tipo, 'aspetta');
  // compra in uno dei due vince
  assert.equal(consiglio(volo(), { ...solaAndata(aspetta), ...ritorno(compra) }, ADESSO).tipo, 'compra');
  assert.equal(consiglio(volo(), { ...solaAndata(compra), ...ritorno(aspetta) }, ADESSO).tipo, 'compra');
  // altrimenti decide l'andata
  assert.equal(consiglio(volo(), { ...solaAndata(aspetta), ...ritorno(nessuna) }, ADESSO).tipo, 'aspetta');
  assert.equal(consiglio(volo(), { ...solaAndata(nessuna), ...ritorno(aspetta) }, ADESSO).tipo, 'nessuno');
});

test('vistoNotte', () => {
  assert.equal(vistoNotte({ visto: '2026-12-10' }, new Date('2026-12-10T15:00:00Z')), 'visto stanotte');
  assert.equal(vistoNotte({ visto: '2026-12-03' }, new Date('2026-12-10T15:00:00Z')), 'visto il 3 dic');
  assert.equal(vistoNotte({ visto: '2026-12-10T02:30:00Z' }, new Date('2026-12-10T15:00:00Z')), 'visto stanotte');
  assert.equal(vistoNotte({ visto: '2026-12-03T02:30:00Z' }, new Date('2026-12-10T15:00:00Z')), 'visto il 3 dic');
});

test('filtraTipo: senza tipo vale weekend', () => {
  const voli = [{ k: 1 }, { k: 2, tipo: 'weekend' }, { k: 3, tipo: 'lungo' }];
  assert.deepEqual(filtraTipo(voli, 'weekend').map(v => v.k), [1, 2]);
  assert.deepEqual(filtraTipo(voli, 'lungo').map(v => v.k), [3]);
});

test('consiglio: «circa 1 settimana» al singolare', () => {
  assert.equal(consiglio(volo(), solaAndata({ rise: 1, motivo: null, giorni: 90 }), ADESSO).testo, 'Puoi aspettare: di solito sale da circa 1 settimana prima');
});

test('consiglio: senza motivo e con meno di 28 giorni il biglietto dice «il consiglio arriva», come lo storico (R12)', () => {
  assert.deepEqual(consiglio(volo(), solaAndata({ rise: null, motivo: null, giorni: 20 }), ADESSO),
    { tipo: 'attesa', testo: 'Il consiglio arriva tra circa 8 giorni' });
  // Da 28 giorni in su niente motivo vuol dire nessun consiglio, come prima.
  assert.equal(consiglio(volo(), solaAndata({ rise: null, motivo: null, giorni: 28 }), ADESSO), null);
});
