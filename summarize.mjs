import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { modes } from './dist/assay.mjs';
const results = process.argv
  .slice(2)
  .flatMap((f) =>
    readFileSync(f, 'utf8')
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l)),
  )
  .sort((a, b) => a.mode - b.mode || a.seed - b.seed);
for (const [i, title] of modes.entries()) {
  const rows = results.filter((t) => t.mode === i);
  assert.equal(new Set(rows.map((t) => t.seed)).size, 30);
  const sum = (k) => rows.reduce((s, t) => s + t[k], 0);
  if ([1, 4, 6].includes(i)) assert.equal(sum('paired'), 0);
  if (i >= 8 && i <= 11) assert.equal(sum('newChanges'), 0);
  if (i === 9) {
    assert.equal(sum('fruit'), 0);
    assert.equal(sum('diversity'), 0);
  }
  console.log(
    title,
    ...['fruit', 'paired', 'mixedFertile', 'failed', 'blocked', 'limited'].map(sum),
    rows.filter((t) => !t.n).length,
  );
}
writeFileSync('dist/trials.json', JSON.stringify(results));
