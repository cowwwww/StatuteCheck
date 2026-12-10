import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {audit, regions, corpus} from './baseline.mjs';
const dir=fileURLToPath(new URL('./',import.meta.url));
const read=p=>fs.readFileSync(dir+p,'utf8');
const output=(p,data)=>fs.writeFileSync(dir+'results/'+p,JSON.stringify(data,null,2)+'\n');
const percent=(n,d)=>d?+(100*n/d).toFixed(2):null;
function transferStudy(){
  const [header,...rows]=read('data/defences.csv').trim().split(/\r?\n/).map(l=>l.split(','));
  const states=header.slice(2);
  const acts=Object.fromEntries(states.map(s=>[s,regions.find(a=>a.jurisdiction===s)]));
  const trials=[], controls=[];
  for(const [model,subject,...numbers] of rows){
    const map=Object.fromEntries(states.map((state,i)=>[state,numbers[i]]));
    for(const from of states){
      const number=map[from]; if(!number) continue;
      const entry=acts[from].sections[number];
      if(!entry || entry.inactive || /repeal|number not used/i.test(entry.heading || '')) {
        throw Error('Inactive or unlocatable reference in the source crosswalk');
      }
      controls.push({state:from,model,number,active:true,sourceUrl:acts[from].base+entry.anchor});
      for(const to of states){
        if(from===to) continue;
        const dest=acts[to], row=dest.sections[number];
        const active=!!row && !row.inactive && !/repeal|number not used/i.test(row.heading||'');
        const match=number===map[to];
        if(match && !active) throw Error('Inactive labelled counterpart');
        trials.push({model,subject,from,to,number,counterpart:map[to]||null,active,match,
          originUrl:acts[from].base+acts[from].sections[number].anchor,
          checkedUrl:dest.base+(row?.anchor||''),counterpartUrl:map[to]?dest.base+dest.sections[map[to]].anchor:null});
      }
    }
  }
  function describe(rows){
    const hits=rows.filter(r=>r.active),wrong=hits.filter(r=>!r.match);
    return {n:rows.length,hits:hits.length,matches:rows.filter(r=>r.match).length,
      collisions:wrong.length,unavailable:rows.length-hits.length,collisionAmongHits:percent(wrong.length,hits.length)};
  }
  return {overall:describe(trials),states,controls,pairs:states.flatMap(from=>states.filter(to=>from!==to).map(to=>({from,to,...describe(trials.filter(r=>r.from===from&&r.to===to))}))),
    omitState:states.map(state=>({state,...describe(trials.filter(r=>r.from!==state&&r.to!==state))})),trials};
}
const clean=s=>s.normalize('NFKC').replace(/\s+/gu,'');
const trigrams=s=>new Set(Array.from({length:Math.max(0,s.length-2)},(_,i)=>s.slice(i,i+3)));
function score(rows,method){
  let tp=0,fp=0,tn=0,fn=0,skipPos=0,skipNeg=0;
  for(const r of rows){
    const v=r[method];
    if(v===null){if(r.supported)skipPos++;else skipNeg++;}
    else if(r.supported){if(v)tp++;else fn++;}
    else if(v)fp++;else tn++;
  }
  const d=tp+fp+tn+fn;
  return {n:rows.length,tp,fp,tn,fn,skipPos,skipNeg,coverage:percent(d,rows.length),
    falseAccept:percent(fp,tn+fp+skipNeg),missedSupport:percent(fn+skipPos,tp+fn+skipPos),selectiveError:percent(fp+fn,d)};
}
function quotesStudy(){
  const fixtures=JSON.parse(read('data/quotations.json'));
  const code=regions.find(a=>a.alias==='民法典');
  const bodies=Object.fromEntries(Object.entries(code.sections).map(([n,v])=>[n,clean(v.blocks[''].join(''))]));
  const all=Object.values(bodies);
  const rows=fixtures.cases.map(c=>{
    const target=bodies[c.article], q=clean(c.quote), grams=trigrams(q), doc=trigrams(target);
    const similarity=[...grams].filter(g=>doc.has(g)).length/grams.size;
    const findings=audit(c.input,corpus).findings;
    const status=findings.length===1?findings[0].status:'unresolved';
    return {id:c.id,case:c.case,origin:c.origin,style:c.style,transform:c.transform,supported:c.supported,
      exists:!!target,anywhere:all.some(s=>s.includes(q)),gram60:similarity>=.60,gram80:similarity>=.80,gram95:similarity>=.95,
      structuredExact:target.includes(q),browser:status==='quote'?true:status==='mismatch'?false:null,status};
  });
  const methods=['exists','anywhere','gram60','gram80','gram95','structuredExact','browser'];
  const blocks=[...new Set(rows.map(r=>r.case))];
  const grouped=(subset)=>Object.fromEntries(methods.map(m=>[m,score(subset,m)]));
  return {families:fixtures.retained.length,blocks:fixtures.blocks,overall:grouped(rows),
    byStyle:Object.fromEntries(['compact','discourse'].map(s=>[s,grouped(rows.filter(r=>r.style===s))])),
    byTransform:Object.fromEntries([...new Set(rows.map(r=>r.transform))].map(t=>[t,grouped(rows.filter(r=>r.transform===t))])),
    omitBlock:blocks.map(block=>({block,metrics:grouped(rows.filter(r=>r.case!==block))})),
    paired:Object.fromEntries(methods.filter(m=>m!=='browser').map(m=>{
      const joint=rows.filter(r=>r.browser!==null),correct=(r,k)=>r[k]===r.supported;
      return [m,{joint:joint.length,browserOnly:joint.filter(r=>correct(r,'browser')&&!correct(r,m)).length,
        baselineOnly:joint.filter(r=>!correct(r,'browser')&&correct(r,m)).length}];
    })),rows};
}
const au=transferStudy(); output('transfer.json',au);
const cn=quotesStudy(); output('quotations.json',cn);
console.log(JSON.stringify({au:au.overall,cn:cn.overall},null,2));
