import {audit} from './checker.mjs';
import {sourceUrl} from './regional.mjs';
const byId = id => document.getElementById(id);
const answer = byId('answer');
let corpus, lastReport;
function element(tag, content, cls) {
  const e = document.createElement(tag);
  e.textContent = content;
  if (cls) e.className = cls;
  return e;
}
function link(text, url) {
  const a = element('a', text);
  a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
  return a;
}
const labels = {quote:'Quotation matched', located:'Section located', missing:'Section not found', mismatch:'Quotation differs', review:'Needs review'};
function edit() {
  byId('count').textContent = answer.value.length.toLocaleString('en-GB') + ' / 30,000';
  byId('report').hidden = true;
  lastReport = null;
  if (corpus) byId('message').textContent = '';
}
answer.addEventListener('input', edit);
byId('example').onclick = () => {
  if (answer.value.trim() && !window.confirm('Replace the current text with the example?')) return;
  const examples = {
    AU: 'Defamation Act 2005 (NSW), s 10A.\n\nDefamation Act 2005 (WA), s 10A.\n\nDefamation Act 2005, s 10A.',
    CN: '《民法典》第一千一百六十五条。\n\n《个人信息保护法》第二条规定：“自然人的个人信息受法律保护”。\n\n《消费者权益保护法》第九百九十九条。',
    UK: 'Section 49(1) of the Consumer Rights Act 2015 states “with reasonable care and skill”.\n\nConsumer Rights Act 2015, s 999 requires an automatic refund.\n\nSection 9(1) of the Consumer Rights Act 2015 provides “all goods must last at least ten years”.'
  };
  answer.value = examples[byId('region').value];
  edit(); answer.focus();
};
byId('check').onclick = () => {
  if (!answer.value.trim()) { byId('message').textContent = 'Paste an answer or load the example first.'; answer.focus(); return; }
  lastReport = audit(answer.value, corpus);
  const rows = lastReport.findings;
  byId('findings').replaceChildren();
  for (const row of rows) {
    const item = element('article','');
    item.append(element('span',labels[row.status], 'badge '+row.status),element('h3',row.citation),element('p',row.detail));
    if (row.edition) item.append(element('small',row.jurisdiction+' · '+row.edition));
    if (row.quote) item.append(element('p','Submitted quotation: “'+row.quote+'”'));
    if (row.excerpt) {
      const details = element('details','');
      details.append(element('summary',row.heading || 'Indexed passage'),element('blockquote',row.excerpt));
      item.append(details);
    }
    if (row.source) item.append(link('Read official source ↗',row.source));
    byId('findings').append(item);
  }
  byId('summary').textContent = rows.length ? rows.length + ' citation findings. Legal interpretation, territorial extent and commencement require separate review.' : 'No supported citation detected. Try an example from the source library. An empty report gives no assurance about the answer.';
  byId('report').hidden = false; byId('message').textContent = 'Review complete.';
  byId('report').scrollIntoView({block:'start'});
};
byId('download').onclick = () => {
  if (!lastReport) return;
  const url = URL.createObjectURL(new Blob([JSON.stringify(lastReport,null,2)],{type:'application/json'}));
  const a = document.createElement('a'); a.href=url; a.download='statutecheck-review.json'; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};
function showSources() {
  const region = byId('region').value;
  const acts = corpus.acts.filter(act=>(act.region || 'UK') === region);
  byId('sources').replaceChildren();
  for (const act of acts) {
    const li=element('li','');
    const title=region==='AU' ? act.title+' ('+act.jurisdiction+')' : act.title;
    li.append(link(title,sourceUrl(act,corpus.date)),element('small',act.edition || corpus.date));
    byId('sources').append(li);
  }
  const count=acts.reduce((n,act)=>n+Object.keys(act.sections).length,0);
  byId('coverage').textContent=count.toLocaleString('en-GB')+' numbered entries across '+acts.length+' statutes in this region.';
  byId('date').textContent='All regions are checked together.';
}
try {
  async function readIndex(path) {
    const response=await fetch(path);
    if (!response.ok) throw Error('Source index unavailable');
    return response.json();
  }
  const [uk,regions]=await Promise.all([readIndex('./data/statutes.json'),readIndex('./data/regions.json')]);
  corpus={...uk, acts:[...uk.acts,...regions]};
  byId('region').onchange=showSources;
  showSources();
  byId('check').disabled=false;
} catch {
  byId('coverage').textContent='The source index could not be loaded.';
  byId('message').textContent='Reload to retrieve the index before reviewing an answer.';
}
