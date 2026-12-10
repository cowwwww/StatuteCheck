// Legal references in Australia conventionally carry a jurisdiction after the year.
const regions = {
  NSW: 'New South Wales', VIC: 'Victoria', QLD: 'Queensland', TAS: 'Tasmania',
  SA: 'South Australia', WA: 'Western Australia', NT: 'Northern Territory',
  ACT: 'Australian Capital Territory'
};
export function titlePattern(act, escapedTitle) {
  if (act.region !== 'AU') return escapedTitle + '(?:\\s*\\(UK\\))?';
  return escapedTitle + '\\s*\\((?:' + act.jurisdiction + '|' + regions[act.jurisdiction] + ')\\)';
}
export function sourceUrl(act, date) {
  return act.region ? act.base : act.base + '/' + date;
}
const digits = '零一二三四五六七八九';
function chineseNumber(n) {
  let text = '', zero = false;
  for (const [place, unit] of [[1000,'千'],[100,'百'],[10,'十'],[1,'']]) {
    const d = Math.floor(n / place) % 10;
    if (!d) { if (text) zero = true; continue; }
    if (zero) text += '零';
    if (!(d === 1 && place === 10 && !text)) text += digits[d];
    text += unit; zero = false;
  }
  return text;
}
function articleNumber(raw) {
  const s = raw.normalize('NFKC');
  if (/^[1-9]\d*$/.test(s)) return s;
  let n=0, d=0;
  for (const ch of s) {
    if (digits.includes(ch)) d=digits.indexOf(ch);
    else { n+=(d||1)*({十:10,百:100,千:1000}[ch]||0); d=0; }
  }
  n+=d;
  return n>0 && n<10000 && chineseNumber(n)===s ? String(n) : null;
}
const numeric = '[0-9０-９零〇一二三四五六七八九十百千]+';
const article = new RegExp('第\\s*('+numeric+')\\s*条','gu');
const subref = new RegExp('^\\s*(?:之'+numeric+'|(?:第\\s*'+numeric+'\\s*[款项目])+|[、至到—–-]\\s*第?'+numeric+'条?)');
// Keep attribution local. Only explicit quotation introductions may connect
// an article to quoted text. A new sentence or a speaker breaks the link.
const directQuote = /^\s*(?:(?:的\s*)?(?:规定|表述|原文)|指出|明确|载明|(?:的\s*)?(?:相关)?(?:条文|原文)(?:如下|为))?\s*[：:，,]?\s*(?:“([^”\n]+)”|「([^」\n]+)」|"([^"\n]+)")/u;
const compact = s => s.normalize('NFKC').replace(/\s+/gu,'');
export function chineseFindings(input, acts) {
  const findings=[];
  for (const m of input.matchAll(article)) {
    const before=input.slice(Math.max(0,m.index-100),m.index);
    const named=before.match(/《([^《》\n]{1,60})》\s*(?:的\s*)?$/u);
    const bare=before.replace(/\s*(?:的\s*)?$/u,'');
    function validBare(name) {
      if (!bare.endsWith(name)) return false;
      const prefix=bare.slice(0,-name.length);
      return !prefix || /[^\p{Script=Han}]$|(?:根据|依据|依照|按照|适用|参见|援引|见|依|按)$/u.test(prefix);
    }
    const act=named ? acts.find(a=>a.title===named[1]||a.alias===named[1]) :
      acts.find(a=>validBare(a.title) || validBare(a.alias));
    const name=named?.[0] || (act && (validBare(act.title)?act.title:act.alias)+before.slice(bare.length)) || '';
    const start=m.index-name.length;
    let end=m.index+m[0].length;
    const extra=input.slice(end).match(subref);
    if(extra) end+=extra[0].length;
    const row={citation:input.slice(start,end),start,end,status:'review',source:act?.base||null,
      detail:'请在条号前注明收录的法律名称，例如《民法典》第十条。'};
    findings.push(row);
    if(!act) continue;
    row.edition=act.edition; row.jurisdiction='CN';
    const number=articleNumber(m[1]);
    if(!number || extra) { row.detail='条号格式、并列条号或款项需要对照官方原文复核。';continue; }
    const entry=act.sections[number];
    if(!entry){ row.status='missing';row.detail='本版本的条文索引中没有这个条号。';continue; }
    row.source=act.base+(entry.anchor||'');
    const lines=entry.blocks[''];
    const quoted=input.slice(end).match(directQuote);
    row.quote=quoted ? quoted[1]||quoted[2]||quoted[3] : null;
    const hit=row.quote && lines.find(line=>compact(line).includes(compact(row.quote)));
    row.excerpt=(hit||lines[0]).slice(0,900);
    row.status=row.quote ? (hit?'quote':'mismatch') : 'located';
    row.detail=row.quote ? (hit?'引文与该条收录的文字吻合。':'未在该条的连续原文中找到这段引文，请核对删节或转述。') :
      '已找到该条，请结合条文及适用条件判断回答中的结论。';
  }
  for (const m of input.matchAll(/《([^《》\n]{1,60}(?:法|法典|条例))》/gu)) {
    const start=m.index, end=start+m[0].length;
    if (findings.some(row=>row.start<=start && row.end>=end)) continue;
    const act=acts.find(a=>a.title===m[1] || a.alias===m[1]);
    findings.push({citation:m[0],start,end,status:'review',source:act?.base||null,
      edition:act?.edition,jurisdiction:act?.jurisdiction,
      detail:act?'已收录该法，请注明条号以核验具体条文。':'该法规名称未在当前资料库中识别，请核对法源。'});
  }
  return findings;
}
