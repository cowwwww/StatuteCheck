import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {audit} from '../checker.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../data/'+name,import.meta.url)));
const uk=read('statutes.json'), regional=read('regions.json');
const corpus={...uk,acts:[...uk.acts,...regional]};
const cases=[
  ['Defamation Act 2005 (NSW), s 10A','located','NSW'],
  ['Defamation Act 2005 (Western Australia), s 10A','missing','WA'],
  ['Defamation Act 2005 (Victoria), s 25','located','VIC'],
  ['section 23 of the Defamation Act 2005 (SA)','located','SA'],
  ['Defamation Act 2006 (NT), s 9','located','NT'],
  ['Civil Law (Wrongs) Act 2002 (ACT), s 122A','located','ACT'],
  ['Defamation Act 2005 (Tas), s 6(1) states “tort of defamation at general law”','quote','TAS'],
  ['section 6(1) of the Defamation Act 2005 (Qld): “tort of defamation at general law”','quote','QLD'],
  ['Defamation Act 2005 (Qld), s 6(1): “everyone always wins”','review','QLD'],
  ['Defamation Act 2005 (VIC), s 10(2)','review','VIC'],
  ['Defamation Act 2005 (NSW), s 48','review','NSW'],
  ['Defamation Act 2005 (NSW), s 9 states “unverified passage”','review','NSW'],
  ['Defamation Act 2005, s 10A','review',null],
  ['Defamation Act 2005 (Cth), s 10A','review',null],
  ['Civil Law (Wrongs) Act 2002 (NSW), s 42','review',null],
  ['《中华人民共和国民法典》第一千一百六十五条','located','CN'],
  ['根据民法典第１０条','located','CN'],
  ['《民法典》的第十条','located','CN'],
  ['《民法典》第一千二百六十一条','missing','CN'],
  ['《民法典》第十条第一款','review','CN'],
  ['《民法典》第十条之一','review','CN'],
  ['《虚构民法典》第九条','review',null],
  ['虚构民法典第九条','review',null],
  ['《民法典》第十十条','review','CN'],
  ['《个人信息保护法》第二条规定：“自然人的个人信息受法律保护”','quote','CN'],
  ['《个人信息保护法》第二条规定：“所有数据必须公开”','mismatch','CN'],
  ['《消费者权益保护法》第六十三条','located','CN']
];
for (const [input,status,region] of cases) test(input,()=>{
  const rows=audit(input,corpus).findings;
  assert.equal(rows.length,1);
  assert.equal(rows[0].status,status);
  assert.equal(rows[0].jurisdiction||null,region);
  assert.equal(input.slice(rows[0].start,rows[0].end),rows[0].citation);
  if(region) assert.ok(rows[0].edition && rows[0].source.startsWith('https://'));
});
test('mixed-language findings appear in the order cited',()=>{
  const result=audit('《民法典》第五条。 Fraud Act 2006, s 2. Defamation Act 2005 (WA), s 1.',corpus);
  assert.deepEqual(result.findings.map(row=>row.jurisdiction),['CN','UK','WA']);
});
test('all mainland China articles are sequential and have statutory text',()=>{
  for(const [name,count] of [['民法典',1260],['个人信息保护法',74],['消费者权益保护法',63]]){
    const {sections}=regional.find(a=>a.alias===name);
    assert.equal(Object.keys(sections).length,count);
    for(let i=1;i<=count;i++) assert.ok(sections[i]?.blocks[''].join('').trim());
  }
});
test('named Australian Act without a section keeps its jurisdiction and edition',()=>{
  const [f]=audit('Defamation Act 2005 (NSW)',corpus).findings;
  assert.equal(f.status,'review'); assert.equal(f.jurisdiction,'NSW'); assert.ok(f.source);
});
test('named Chinese law without an article requests a pinpoint',()=>{
  const [f]=audit('根据《民法典》处理。',corpus).findings;
  assert.equal(f.status,'review'); assert.equal(f.jurisdiction,'CN'); assert.ok(f.source);
});
test('Chinese literal quotation introductions keep the article boundary', () => {
  const art = '《民法典》第二十七条';
  const literal = '父母是未成年子女的监护人。';
  for (const intro of ['的相关原文如下：', '的规定：', '条文为：', '的原文：']) {
    const [row] = audit(art + intro + '“' + literal + '”', corpus).findings;
    assert.equal(row.status, 'quote', intro);
  }
  assert.equal(audit(art+'的相关原文如下：“监护一律由法院承担。”', corpus).findings[0].status, 'mismatch');
  for (const intro of ['。申请人说：', '，律师的意见如下：', ' 第二十八条规定：']) {
    assert.equal(audit(art + intro + '“' + literal + '”', corpus).findings[0].status, 'located');
  }
});
test('replay the Civil Code quotation challenge after the parser correction', () => {
  const challenge = JSON.parse(readFileSync(new URL('../research/data/quotations.json', import.meta.url)));
  for (const row of challenge.cases) {
    const findings = audit(row.input, corpus).findings;
    assert.deepEqual(findings.map(f => f.status), [row.supported ? 'quote' : 'mismatch'], row.id);
  }
});
