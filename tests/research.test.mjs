import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = name => JSON.parse(readFileSync(new URL('../research/'+name, import.meta.url)));

test('every assigned source provision has exactly five distinct destination states', () => {
  const {states, trials, controls, overall, pairs} = read('results/transfer.json');
  const groups = Map.groupBy(trials, r => r.from + '/' + r.model);
  assert.equal(controls.length, groups.size);
  for (const control of controls) assert.ok(control.active && groups.has(control.state + '/' + control.model));
  for (const rows of groups.values()) {
    assert.deepEqual(new Set(rows.map(r => r.to)), new Set(states.filter(s => s !== rows[0].from)));
  }
  assert.equal(overall.n, trials.length);
  assert.equal(overall.hits, overall.matches + overall.collisions);
  assert.equal(pairs.length, states.length * (states.length - 1));
});

test('paired quotation introductions retain the same source, assigned article, wording and label', () => {
  const data = read('data/quotations.json');
  const scores = read('results/quotations.json');
  const groups = Map.groupBy(data.cases, row => row.origin + '/' + row.transform);
  for (const [left, right, ...extra] of groups.values()) {
    assert.equal(extra.length, 0);
    assert.notEqual(left.style, right.style);
    for (const key of ['case', 'quote', 'article', 'supported']) assert.equal(left[key], right[key]);
  }
  assert.deepEqual(data.cases.map(r => r.id), scores.rows.map(r => r.id));
});

test('external answers share prompts and every summary is recoverable from the archived rows', () => {
  const {models, pairedIdentity} = read('results/lawbench.json');
  const prompts = m => m.rows.map(r => [r.id, r.promptSHA256]);
  assert.deepEqual(prompts(models[0]), prompts(models[1]));
  const joint = {};
  for (let i = 0; i < models[0].rows.length; i++) {
    const ids = models.map(m => m.rows[i].referenceIdentity);
    if (ids.includes('unresolved')) continue;
    const key = ids.map(v => v === 'same' ? 'same' : 'different').join(' / ');
    joint[key] = (joint[key] || 0) + 1;
  }
  assert.deepEqual(joint, pairedIdentity);
  for (const {rows,summary:s} of models) {
    const pairs = rows.flatMap(r => r.pairs);
    const labelled = pairs.filter(p => p.gold !== null);
    const decided = labelled.filter(p => p.prediction !== null);
    assert.equal(rows.length, s.answers);
    assert.equal(rows.filter(r => Object.keys(r.statuses).length).length, s.anyFinding);
    assert.equal(rows.filter(r => r.statuses.quote || r.statuses.mismatch).length, s.anyLiteralDecision);
    assert.equal(rows.filter(r => r.pairs.length).length, s.eligibleAnswers);
    assert.equal(pairs.length, s.pairs);
    assert.equal(labelled.length, s.labelled);
    assert.equal(labelled.filter(p => p.gold).length, s.supported);
    assert.equal(decided.length, s.decided);
    assert.equal(decided.filter(p => p.prediction && !p.gold).length, s.falseAccept);
    assert.equal(decided.filter(p => !p.prediction && p.gold).length, s.falseReject);
    const counts = Object.fromEntries([...Map.groupBy(rows, r => r.referenceIdentity)].map(([k,v]) => [k,v.length]));
    assert.deepEqual(s.referenceIdentity, counts);
  }
});
