// Il grafico relativo di «Quando comprare» (stesso volo / stesso weekend): il disegno SVG e il cursore da toccare.
// graficoRelativo e le funzioni settimana… sono pure (girano anche nei test in Node); rendiToccabile collega il
// cursore a dito, mouse e tastiera nel browser. Le misure sono quelle degli altri grafici dello storico.
import { h, grezzo } from './html.js';
import { scale, settimaneVisibili, percorsi, scalaPercento, areaDaOsservare, SETTIMANE_GRIGIE } from './storico-logica.js';

// Il disegno (viewBox) è largo quanto il suo posto sulla pagina, così le scritte restano a 12 px anche sul telefono.
export const M = { su: 14, destra: 14, giu: 30, sinistra: 48 };
export const misure = larghezza => {
  const L = Math.round(Math.min(760, Math.max(280, larghezza || 600)));
  return { L, A: L < 480 ? 200 : 240 };
};

const tondo = n => Math.round(n * 100) / 100;

// +20%, 0%, −20% (meno vero, U+2212).
export const etichettaPercento = v => (v > 0 ? `+${v}%` : v < 0 ? `−${-v}%` : '0%');

// x = settimane prima della partenza, da max(12, la più lontana vista) a 0 («partenza» a destra); y = variazione
// rispetto alla settimana della partenza. Restituisce { svg, punti, L }: punti sono le settimane visibili, per
// settimana crescente, con x e y nel disegno (il cursore si aggancia solo a loro).
export function graficoRelativo(righe, { etichetta, larghezza }) {
  const { L, A } = misure(larghezza);
  // La settimana 0 vale 0% per costruzione: se è l'unica vista il grafico è vuoto (grigio e riquadro «Ancora nessuna…»).
  const tutte = settimaneVisibili(righe);
  const visibili = tutte.some(r => r[0] > 0) ? tutte : [];
  const vista = visibili.length ? visibili.at(-1)[0] : 0;
  const lontana = Math.max(SETTIMANE_GRIGIE, vista);
  const sx = scale(lontana, 0, M.sinistra, L - M.destra);
  let { lo, hi, tacche } = scalaPercento(visibili);
  if (lo === hi) ({ lo, hi, tacche } = { lo: -20, hi: 20, tacche: [-20, -10, 0, 10, 20] });
  const syPercento = scale(lo, hi, A - M.giu, M.su);
  const sy = v => syPercento(Math.round(v * 1000) / 10);
  const basso = A - M.giu;

  // Righe orizzontali: tutte; le scritte solo se stanno ad almeno 22 px (lo 0% sempre).
  const distanza = (basso - M.su) / Math.max(1, tacche.length - 1);
  const passo = tacche.length > 1 ? tacche[1] - tacche[0] : 10;
  const conScritta = v => v === 0 || distanza >= 22 || v % (2 * passo) === 0;
  const righeY = tacche.map(v => {
    const y = tondo(syPercento(v));
    const riga = v === 0
      ? h`<line class="grafico__zero" x1="${M.sinistra}" x2="${L - M.destra}" y1="${y}" y2="${y}"/>`
      : h`<line class="grafico__riga" x1="${M.sinistra}" x2="${L - M.destra}" y1="${y}" y2="${y}"/>`;
    const scritta = conScritta(v) ? h`<text class="grafico__asse${v === 0 ? ' grafico__asse--zero' : ''}" x="${M.sinistra - 8}" y="${y + 4}" text-anchor="end">${etichettaPercento(v)}</text>` : '';
    return riga + scritta;
  }).join('');

  // L'area grigia: solo le settimane oltre la più lontana vista (areaDaOsservare), mai sopra una settimana vista o il
  // cursore. La scritta sta in orizzontale se c'è posto, in verticale se il grigio è largo almeno una riga di testo
  // con un po' d'aria; più stretto, niente scritta (il grigio da solo basta).
  const area = areaDaOsservare(visibili);
  let grigio = '';
  if (area) {
    const finoA = tondo(sx(area.a));
    const largo = tondo(finoA - M.sinistra);
    const centro = tondo(M.sinistra + largo / 2);
    const mezzo = tondo((M.su + basso) / 2);
    const scritta = largo >= 150
      ? h`<text class="grafico__da-osservare-testo" x="${centro}" y="${M.su + 20}" text-anchor="middle">ancora da osservare</text>`
      : largo >= 20
        ? h`<text class="grafico__da-osservare-testo" x="${centro}" y="${mezzo}" text-anchor="middle" dominant-baseline="central" transform="rotate(-90 ${centro} ${mezzo})">ancora da osservare</text>`
        : '';
    // Il bordo tratteggiato solo se il grigio non arriva alla partenza (lì c'è già il bordo del grafico).
    const bordo = area.a > 0 ? h`<line class="grafico__da-osservare-bordo" x1="${finoA}" x2="${finoA}" y1="${M.su}" y2="${basso}"/>` : '';
    grigio = h`<rect class="grafico__da-osservare" x="${M.sinistra}" y="${M.su}" width="${largo}" height="${basso - M.su}"/>` + bordo + scritta;
  }

  // Tacche orizzontali ad almeno 80 px: «partenza» a destra, le settimane verso sinistra.
  const quante = Math.max(2, Math.floor((L - M.sinistra - M.destra) / 80));
  const ogni = Math.max(1, Math.ceil(lontana / (quante - 1)));
  const tx = [];
  for (let w = 0; w <= lontana; w += ogni) tx.push(w);
  const ancora = w => (w === 0 ? 'end' : sx(w) - M.sinistra < 30 ? 'start' : 'middle');
  const asseX = tx.map(w => h`<text class="grafico__asse" x="${tondo(sx(w))}" y="${A - 8}" text-anchor="${ancora(w)}">${w === 0 ? 'partenza' : `${w} sett.`}</text>`).join('');

  const { linea, fascia } = percorsi(visibili, sx, sy);
  const punti = visibili.map(r => ({ w: r[0], x: tondo(sx(r[0])), y: tondo(sy(r[1])), riga: r }));
  // Una settimana vista da sola (buchi ai due lati) non fa linea: ha il suo pallino e il suo tratto di fascia.
  const viste = new Set(visibili.map(r => r[0]));
  const sole = visibili.filter(r => !viste.has(r[0] - 1) && !viste.has(r[0] + 1)).map(r => {
    const x = tondo(sx(r[0]));
    return h`<line class="grafico__fascia-sola" x1="${x}" x2="${x}" y1="${tondo(sy(r[3]))}" y2="${tondo(sy(r[2]))}"/><circle class="grafico__nodo" cx="${x}" cy="${tondo(sy(r[1]))}" r="4"/>`;
  }).join('');

  const svg = h`<svg class="grafico grafico--relativo" viewBox="0 0 ${L} ${A}" role="img" aria-label="${etichetta}" tabindex="0" preserveAspectRatio="xMidYMid meet">
  ${grezzo(grigio)}
  ${grezzo(righeY)}
  <path class="grafico__fascia" d="${fascia}"/>
  <path class="grafico__linea" d="${linea}"/>
  ${grezzo(sole)}
  ${grezzo(asseX)}
  <g class="grafico__cursore" data-cursore visibility="hidden">
    <line class="grafico__cursore-linea" data-cursore-linea x1="0" x2="0" y1="${M.su}" y2="${basso}"/>
    <circle class="grafico__cursore-punto" data-cursore-punto cx="0" cy="0" r="6"/>
  </g>
</svg>`;
  return { svg, punti, L };
}

// La settimana visibile più vicina a x (nel disegno), oppure null.
export function settimanaVicina(punti, x) {
  let migliore = null;
  for (const p of punti ?? []) if (!migliore || Math.abs(p.x - x) < Math.abs(migliore.x - x)) migliore = p;
  return migliore;
}

// Tastiera: ← più lontana dalla partenza, → più vicina, Home la più lontana, End la partenza. null se il tasto non vale.
export function settimanaDaTasto(punti, attuale, tasto) {
  if (!punti?.length || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(tasto)) return null;
  if (tasto === 'Home') return punti.at(-1);
  if (tasto === 'End') return punti[0];
  if (!attuale) return tasto === 'ArrowLeft' ? punti.at(-1) : punti[0];
  const i = punti.findIndex(p => p.w === attuale.w);
  return punti[Math.max(0, Math.min(punti.length - 1, i + (tasto === 'ArrowLeft' ? 1 : -1)))];
}

// Nel browser: il cursore segue il dito (pointer capture; il grafico ha touch-action: pan-y, così la pagina scorre
// ancora in verticale), il mouse e le frecce. mostra(punto) riempie il riquadro della settimana.
export function rendiToccabile(svg, punti, mostra, iniziale = null) {
  const cursore = svg.querySelector('[data-cursore]');
  const linea = svg.querySelector('[data-cursore-linea]');
  const pallino = svg.querySelector('[data-cursore-punto]');
  let attuale = null;
  let premuto = false;
  const vai = p => {
    if (!p) return;
    if (cursore.getAttribute('visibility') === 'hidden') {
      // La prima volta il cursore compare già al suo posto, senza scivolare da sinistra.
      cursore.classList.add('grafico__cursore--fermo');
      requestAnimationFrame(() => requestAnimationFrame(() => cursore.classList.remove('grafico__cursore--fermo')));
    }
    cursore.setAttribute('visibility', 'visible');
    linea.style.transform = `translate(${p.x}px, 0)`;
    pallino.style.transform = `translate(${p.x}px, ${p.y}px)`;
    if (attuale?.w === p.w) return;
    attuale = p;
    mostra(p);
  };
  const daEvento = ev => {
    const r = svg.getBoundingClientRect();
    if (!r.width) return null;
    return settimanaVicina(punti, ((ev.clientX - r.left) * svg.viewBox.baseVal.width) / r.width);
  };
  svg.addEventListener('pointerdown', ev => {
    if (!punti.length) return;
    premuto = true;
    try {
      svg.setPointerCapture(ev.pointerId);
    } catch {
      // Un puntatore che il browser non conosce più: il cursore si muove lo stesso.
    }
    vai(daEvento(ev));
  });
  svg.addEventListener('pointermove', ev => {
    if (premuto || ev.pointerType === 'mouse') vai(daEvento(ev));
  });
  const lascia = () => { premuto = false; };
  svg.addEventListener('pointerup', lascia);
  svg.addEventListener('pointercancel', lascia);
  svg.addEventListener('keydown', ev => {
    const p = settimanaDaTasto(punti, attuale, ev.key);
    if (!p) return;
    ev.preventDefault();
    vai(p);
  });
  if (iniziale) vai(iniziale);
}
