import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { espandiPremium, urlCompagnia } from '../../sito/statico/js/premium-dati.js';
import { voliPremium, compattaVolo } from '../../sito/storico-dati.js';
import { chiaveVolo } from '../../sito/statico/js/formati.js';

const premium = JSON.parse(readFileSync(new URL('./fixtures/storico/premium.json', import.meta.url), 'utf8'));
const ADESSO = new Date(Date.parse(premium.generatedAt) + 6 * 3600e3);

test('premium.json del sito: senza k e url; espandiPremium li ricostruisce uguali agli originali', () => {
  const pieni = voliPremium({ 'premium.json': premium }, { adesso: ADESSO, voliOrari: [] });
  const scritto = JSON.parse(JSON.stringify({ generato: 'x', voli: pieni.map(compattaVolo), consigli: { 'BRI-STN|Ryanair': { rise: null } } }));
  for (const v of scritto.voli) assert.ok(!('k' in v) && !('url' in v));
  const { generato, voli, consigli } = espandiPremium(scritto);
  assert.equal(generato, 'x');
  assert.deepEqual(consigli, scritto.consigli);
  assert.deepEqual(voli, pieni);
  const lungo = voli.find(v => v.tipo === 'lungo');
  const voce = premium.entries.find(e => e.kind === 'lungo');
  assert.equal(lungo.k, chiaveVolo(lungo));
  assert.equal(lungo.url, voce.out.bookingUrl);
});

test('urlCompagnia: Ryanair e Wizz Air come nei file Premium; una compagnia sconosciuta tiene il suo url', () => {
  assert.equal(urlCompagnia('Wizz Air', 'BGY', 'OTP', '2027-04-02'), 'https://wizzair.com/it-it/booking/select-flight/BGY/OTP/2027-04-02/null/1/0/0/null');
  assert.equal(urlCompagnia('Ryanair', 'BRI', 'FCO', '2026-12-12'), premium.entries[0].out.bookingUrl);
  assert.equal(urlCompagnia('Altra', 'BRI', 'FCO', '2026-12-12'), null);
  const v = { ...voliPremium({ 'premium.json': premium }, { adesso: ADESSO, voliOrari: [] })[0], cia: 'Altra', url: 'https://altra.example/x' };
  const c = compattaVolo(v);
  assert.equal(c.url, 'https://altra.example/x');
  assert.equal(espandiPremium({ voli: [c] }).voli[0].url, 'https://altra.example/x');
});
