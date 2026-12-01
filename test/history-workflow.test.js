import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const yml = readFileSync(new URL('../.github/workflows/history.yml', import.meta.url), 'utf8');
const sh = readFileSync(new URL('../scripts/publish-summary.sh', import.meta.url), 'utf8');

// Il passo (da «- id:», «- if:» o «- run:») che contiene il testo dato, fino al passo successivo.
function passoCon(testo) {
  const passi = yml.split('\n      - ');
  const p = passi.filter(s => s.includes(testo));
  assert.equal(p.length, 1, testo);
  return p[0];
}

test('history.yml: il riepilogo gira per ogni gruppo, con GRUPPO', () => {
  const summary = passoCon('id: summary');
  assert.doesNotMatch(summary, /matrix\.gruppo ==/);
  assert.match(summary, /GRUPPO: \$\{\{ matrix\.gruppo \}\}/);
});

test('history.yml: il riepilogo va sul ramo summary<suffisso>, solo se lo storico è pubblicato', () => {
  const pub = passoCon('publish-summary.sh');
  assert.doesNotMatch(pub, /matrix\.gruppo ==/);
  assert.match(pub, /steps\.summary\.outcome == 'success' && steps\.publish_history\.outcome == 'success'/);
  assert.match(pub, /publish-summary\.sh \.\/summary summary\$\{\{ matrix\.suffix \}\}/);
});

test('history.yml: nessuna condizione puglia sui passi del riepilogo', () => {
  assert.doesNotMatch(yml, /matrix\.gruppo == 'puglia'/);
});

test('publish-summary.sh: ramo come secondo argomento, default summary, ramo temporaneo unico', () => {
  assert.match(sh, /branch="\$\{2:-summary\}"/);
  assert.match(sh, /refs\/heads\/\$branch/);
  assert.match(sh, /-b "\$branch-pub"/);
  assert.match(sh, /git -C "\$wt" push -q -f origin "HEAD:refs\/heads/);
  assert.doesNotMatch(sh, /summary-pub/);
});
