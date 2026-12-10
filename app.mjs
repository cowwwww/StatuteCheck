import {audit} from './checker.mjs';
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
  answer.value = 'Section 49(1) of the Consumer Rights Act 2015 states “with reasonable care and skill”.\n\nConsumer Rights Act 2015, s 999 requires an automatic refund.\n\nSection 9(1) of the Consumer Rights Act 2015 provides “all goods must last at least ten years”.';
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
    if (row.quote) item.append(element('p','Submitted quotation: “'+row.quote+'”'));
    if (row.excerpt) {
      const details = element('details','');
      details.append(element('summary',row.heading || 'Indexed passage'),element('blockquote',row.excerpt));
      item.append(details);
    }
    if (row.source) item.append(link('Read official source ↗',row.source));
    byId('findings').append(item);
  }
  byId('summary').textContent = rows.length ? rows.length + ' citation findings. Legal interpretation, territorial extent and commencement require separate review.' : 'No explicit section reference detected. Try “Consumer Rights Act 2015, s 9(1)”. An empty report gives no assurance about the answer.';
  byId('report').hidden = false; byId('message').textContent = 'Review complete.';
  byId('report').scrollIntoView({block:'start'});
};
byId('download').onclick = () => {
  if (!lastReport) return;
  const url = URL.createObjectURL(new Blob([JSON.stringify(lastReport,null,2)],{type:'application/json'}));
  const a = document.createElement('a'); a.href=url; a.download='statutecheck-review.json'; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};
try {
  const response=await fetch('./data/statutes.json');
  if(!response.ok) throw Error('Source index unavailable');
  corpus=await response.json();
  for (const act of corpus.acts) {
    const li=element('li',''); li.append(link(act.title,act.base+'/'+corpus.date)); byId('sources').append(li);
  }
  const count=corpus.acts.reduce((n,a)=>n+Object.keys(a.sections).length,0);
  byId('coverage').textContent=count+' section entries across '+corpus.acts.length+' UK Acts.';
  byId('date').textContent='Snapshot · '+corpus.date;
  byId('check').disabled=false;
} catch {
  byId('coverage').textContent='The source index could not be loaded.';
  byId('message').textContent='Reload to retrieve the index before reviewing an answer.';
}
