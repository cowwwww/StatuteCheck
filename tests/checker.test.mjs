import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {audit} from '../checker.mjs';
const corpus = JSON.parse(readFileSync(new URL('../data/statutes.json',import.meta.url)));
const cases = [
 ['Consumer Rights Act 2015, s. 9(2)(a)', 'located'],
 ['section 49(1) of the Consumer Rights Act 2015 states “with reasonable care and skill”.', 'quote'],
 ['Consumer Rights Act 2015, s 49(1): "WITH  reasonable care and skill"', 'quote'],
 ['Consumer Rights Act 2015, s 49(1): "are and skill"', 'mismatch'],
 ['“with reasonable care and skill” (Consumer Rights Act 2015, s 49(1))', 'quote'],
 ['Consumer Rights Act 2015, s 49(2): "with reasonable care and skill"', 'mismatch'],
 ['Theft Act 1968, s 9999','missing'],
 ['section 7 of the Made Up Act 2009','review'],
 ['section 7 of the Fraud Act 2099','review'],
 ['Equality Act 2010 (NSW), section 1','review'],
 ['section 1 of the Equality Act 2010 (NSW)','review'],
 ['Consumer Rights Act 2015, s 9(80)','review'],
 ['Fraud Act 2006, sections 1–4','review'],
 ['Consumer Rights Act 2015, s 9(2)(a)-(c)','review'],
 ['Consumer Rights Act 2015, section 9.1','review'],
 ['Section 9 in isolation','review'],
 ['Fraud Act 2006 §2','located'],
 ['theft act 1968 s 1','located'],
];
for(const [input,status] of cases) test(input,()=>{
  const {findings}=audit(input,corpus);
  assert.equal(findings.length,1); assert.equal(findings[0].status,status);
  const f=findings[0]; assert.equal(input.slice(f.start,f.end),f.citation);
});
test('ordinary prose makes no citation finding',()=>assert.deepEqual(audit('Consider the available evidence.',corpus).findings,[]));
test('does not carry Act context between sentences',()=>{
  const statuses=audit('Fraud Act 2006 s 1. Other legislation applies under s 500.',corpus).findings.map(f=>f.status);
  assert.deepEqual(statuses,['located','review']);
});
test('all indexed Acts carry reproducible source metadata',()=>{
  assert.equal(corpus.acts.length,4);
  for(const act of corpus.acts){
    assert.ok(Object.keys(act.sections).length>=15);
    assert.match(act.sha256,/^[a-f0-9]{64}$/);
    assert.ok(act.xml.endsWith('/'+corpus.date+'/data.xml'));
  }
});
test('unindexed named Act without a section remains visible for review',()=>{
  const [finding]=audit('The Digital Parrot Act 2099 requires registration.',corpus).findings;
  assert.equal(finding.status,'review'); assert.equal(finding.source,null);
});
test('extended fictitious Act title is not matched to the shorter real Act',()=>{
  assert.deepEqual(audit('Imaginary Consumer Rights Act 2015, s 9',corpus).findings.map(f=>f.status),['review']);
});
test('named Act without pinpoint links to its edition',()=>{
  assert.ok(audit('See the Equality Act 2010.',corpus).findings[0].source.endsWith(corpus.date));
});
