import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  M, misure, graficoRelativo, settimanaVicina, settimanaDaTasto, etichettaPercento,
} from '../../sito/statico/js/storico-grafico.js';

// Settimane 0–5 viste, 6 sotto soglia (buco), 7–8 viste, 9 sotto soglia, 10 vista da sola.
const righe = [
  [0, 0, 0, 0, 12], [1, -0.03, -0.08, 0.02, 11], [2, -0.06, -0.12, 0, 10], [3, -0.09, -0.16, -0.02, 9],
  [4, -0.12, -0.2, -0.04, 8], [5, -0.15, -0.24, -0.06, 7], [6, -0.14, -0.25, -0.05, 2], [7, -0.18, -0.28, -0.08, 5],
  [8, -0.2, -0.3, -0.1, 4], [9, -0.21, -0.31, -0.1, 1], [10, -0.22, -0.33, -0.12, 3],
];

test('etichettaPercento: +20%, 0%, −20% col meno vero', () => {
  assert.equal(etichettaPercento(20), '+20%');
  assert.equal(etichettaPercento(0), '0%');
  assert.equal(etichettaPercento(-20), '−20%');
});

test('graficoRelativo: img con tabindex ed etichetta, punti solo sulle settimane visibili', () => {
  const { svg, punti, L } = graficoRelativo(righe, { etichetta: 'Ryanair & co', larghezza: 343 });
  assert.equal(L, 343);
  assert.match(svg, /^<svg class="grafico grafico--relativo" viewBox="0 0 343 200" role="img" aria-label="Ryanair &amp; co" tabindex="0"/);
  assert.deepEqual(punti.map(p => p.w), [0, 1, 2, 3, 4, 5, 7, 8, 10]);
  // La partenza a destra, le settimane lontane a sinistra: x scende al crescere di w.
  assert.equal(punti[0].x, 343 - M.destra);
  assert.ok(punti.every((p, i) => i === 0 || p.x < punti[i - 1].x));
  assert.deepEqual(punti.find(p => p.w === 3).riga, righe[3]);
});

test('graficoRelativo: almeno 12 settimane, area grigia solo oltre la settimana vista più lontana', () => {
  const { svg, punti } = graficoRelativo(righe, { etichetta: 'x', larghezza: 600 });
  const sx = w => M.sinistra + ((12 - w) / 12) * (600 - M.destra - M.sinistra);
  assert.equal(punti.find(p => p.w === 10).x, Math.round(sx(10) * 100) / 100);
  const grigio = svg.match(/<rect class="grafico__da-osservare" x="([\d.]+)" y="[\d.]+" width="([\d.]+)"/);
  assert.ok(grigio, 'manca l\'area grigia');
  assert.equal(+grigio[1], M.sinistra);
  // Finisce a metà tra la 11 e la 10: la 10 vista (e il cursore lì sopra) resta fuori dal grigio.
  assert.ok(Math.abs(+grigio[1] + +grigio[2] - sx(10.5)) < 0.02);
  assert.ok(+grigio[1] + +grigio[2] < punti.find(p => p.w === 10).x - 8);
  assert.ok(svg.includes('ancora da osservare'));
  assert.ok(svg.includes('>partenza</text>'));
});

test('graficoRelativo: oltre 12 settimane l\'asse si allunga e l\'area grigia sparisce', () => {
  const lunghe = [[0, 0, 0, 0, 5], [15, -0.1, -0.2, 0, 4]];
  const { svg, punti } = graficoRelativo(lunghe, { etichetta: 'x', larghezza: 600 });
  assert.equal(punti.at(-1).x, M.sinistra);
  assert.ok(!svg.includes('grafico__da-osservare'));
});

test('graficoRelativo: la riga dello 0% più forte con «0%», tacche col segno', () => {
  const { svg } = graficoRelativo(righe, { etichetta: 'x', larghezza: 600 });
  assert.match(svg, /<line class="grafico__zero"/);
  assert.match(svg, />0%<\/text>/);
  assert.match(svg, />−20%<\/text>/);
  assert.ok(!svg.includes('>-20%<'), 'il meno è U+2212');
});

test('graficoRelativo: una settimana vista da sola (buchi ai due lati) ha il suo pallino', () => {
  const { svg, punti } = graficoRelativo(righe, { etichetta: 'x', larghezza: 600 });
  const sola = punti.find(p => p.w === 10);
  const nodi = [...svg.matchAll(/<circle class="grafico__nodo" cx="([\d.]+)" cy="([\d.]+)"/g)];
  assert.equal(nodi.length, 1);
  assert.equal(+nodi[0][1], sola.x);
  assert.equal(+nodi[0][2], sola.y);
});

test('graficoRelativo: senza settimane visibili solo l\'area grigia, nessuna linea, nessun punto', () => {
  const { svg, punti } = graficoRelativo([], { etichetta: 'x', larghezza: 600 });
  assert.equal(punti.length, 0);
  assert.ok(svg.includes('grafico__da-osservare'));
  assert.match(svg, /<path class="grafico__linea" d=""/);
  assert.ok(svg.includes('>0%</text>'));
});

test('graficoRelativo: la scritta grigia sta dentro il grigio, o non c\'è se il grigio è troppo stretto', () => {
  // 12 → 10,5 a 343 px: poco più di 40 px, la scritta va in verticale dentro il grigio.
  const { svg } = graficoRelativo(righe, { etichetta: 'x', larghezza: 343 });
  const rett = svg.match(/<rect class="grafico__da-osservare" x="([\d.]+)" y="[\d.]+" width="([\d.]+)"/);
  const scritta = svg.match(/<text class="grafico__da-osservare-testo" x="([\d.]+)"[^>]*rotate/);
  assert.ok(scritta, 'scritta verticale');
  assert.ok(+scritta[1] > +rett[1] + 6 && +scritta[1] < +rett[1] + +rett[2] - 6);
  // Vista la 11: il grigio è largo mezza settimana, troppo poco per la scritta.
  const stretta = graficoRelativo([[0, 0, 0, 0, 9], [11, -0.1, -0.2, 0, 3]], { etichetta: 'x', larghezza: 343 }).svg;
  assert.ok(stretta.includes('grafico__da-osservare"'));
  assert.ok(!stretta.includes('ancora da osservare'));
});

test('graficoRelativo: con la sola settimana 0 visibile è lo stato vuoto (grigio fino alla partenza, nessun pallino)', () => {
  const { svg, punti } = graficoRelativo([[0, 0, 0, 0, 6], [3, -0.1, -0.2, 0, 2]], { etichetta: 'x', larghezza: 600 });
  assert.equal(punti.length, 0);
  assert.ok(!svg.includes('grafico__nodo'));
  assert.ok(!svg.includes('grafico__fascia-sola'));
  assert.match(svg, /<path class="grafico__linea" d=""/);
  const rett = svg.match(/<rect class="grafico__da-osservare" x="([\d.]+)" y="[\d.]+" width="([\d.]+)"/);
  assert.ok(Math.abs(+rett[1] + +rett[2] - (600 - M.destra)) < 0.02);
});

test('graficoRelativo: il cursore (linea e pallino) parte nascosto', () => {
  const { svg } = graficoRelativo(righe, { etichetta: 'x', larghezza: 600 });
  assert.match(svg, /<g class="grafico__cursore" data-cursore visibility="hidden">/);
});

test('misure: come gli altri grafici', () => {
  assert.deepEqual(misure(343), { L: 343, A: 200 });
  assert.deepEqual(misure(900), { L: 760, A: 240 });
});

test('settimanaVicina: si aggancia alla settimana visibile più vicina in x', () => {
  const { punti } = graficoRelativo(righe, { etichetta: 'x', larghezza: 600 });
  const p6 = M.sinistra + ((12 - 6) / 12) * (600 - M.destra - M.sinistra);
  assert.ok([5, 7].includes(settimanaVicina(punti, p6).w), 'la 6 non si vede: si va alla 5 o alla 7');
  assert.equal(settimanaVicina(punti, 0).w, 10);
  assert.equal(settimanaVicina(punti, 9999).w, 0);
  assert.equal(settimanaVicina([], 100), null);
});

test('settimanaDaTasto: ← più lontana, → più vicina, Home/End agli estremi', () => {
  const { punti } = graficoRelativo(righe, { etichetta: 'x', larghezza: 600 });
  const di = w => punti.find(p => p.w === w);
  assert.equal(settimanaDaTasto(punti, di(5), 'ArrowLeft').w, 7);
  assert.equal(settimanaDaTasto(punti, di(5), 'ArrowRight').w, 4);
  assert.equal(settimanaDaTasto(punti, di(10), 'ArrowLeft').w, 10);
  assert.equal(settimanaDaTasto(punti, di(0), 'ArrowRight').w, 0);
  assert.equal(settimanaDaTasto(punti, di(3), 'Home').w, 10);
  assert.equal(settimanaDaTasto(punti, di(3), 'End').w, 0);
  assert.equal(settimanaDaTasto(punti, null, 'ArrowLeft').w, 10);
  assert.equal(settimanaDaTasto(punti, di(3), 'a'), null);
  assert.equal(settimanaDaTasto([], null, 'ArrowLeft'), null);
});
