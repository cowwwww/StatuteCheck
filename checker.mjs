import {chineseFindings, sourceUrl, titlePattern} from './regional.mjs';
const marker = /(\bsections?|\bss?\.?|§§?)[ \t]*(\d+[a-zA-Z]*)([ \t]*(?:\([ \t]*[a-zA-Z0-9]+[ \t]*\)[ \t]*)*)/gi;
const listTail = /^\s*(?:[-–—,]|and\b|to\b)\s*(?:s\.?\s*)?(?:\d|\()/i;
const escape = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const normalize = value => value.normalize('NFKC').toLowerCase()
  .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();

function identifyAct(before, after, acts) {
  const candidates = [];
  for (const act of acts) {
    if (act.region === 'CN') continue;
    const title = titlePattern(act, escape(act.title) + '\\b');
    const left = before.match(new RegExp('\\b' + title + '[,;: \\t]*$', 'i'));
    const right = after.match(new RegExp('^[ \\t,]*(?:(?:of|under)\\s+)?(?:the\\s+)?' + title, 'i'));
    // A longer named Act can share a suffix with an indexed title.
    const prefix = left ? before.slice(0, left.index) : '';
    const extendedTitle = /\b[A-Z][a-z]+\s+$/.test(prefix) &&
      !/\b(?:The|Under|See|In|Per|Cf|Compare|According to)\s+$/i.test(prefix);
    if (left && !extendedTitle) candidates.push({act, left: left[0].length, right: 0});
    if (right) candidates.push({act, left: 0, right: right[0].length});
  }
  return candidates.length === 1 ? candidates[0] : null;
}

function associatedQuote(left, right) {
  const following = right.match(/^[ \t,:—–-]*(?:(?:provides|states|reads|says)(?: that)?[ \t,:—–-]*)?(?:“([^”\n]+)”|"([^"\n]+)")/i);
  if (following) return following[1] ?? following[2];
  const preceding = left.match(/(?:“([^“”\n]+)”|"([^"\n]+)")\s*[,;(]?\s*(?:(?:under|per|see|in)\s+(?:the\s+)?)?$/i);
  return preceding ? preceding[1] ?? preceding[2] : null;
}

export function audit(input, corpus) {
  const findings = chineseFindings(input, corpus.acts.filter(a => a.region === 'CN'));
  for (const match of input.matchAll(marker)) {
    const raw = match[0].trimEnd();
    const before = input.slice(Math.max(0, match.index - 260), match.index);
    const after = input.slice(match.index + raw.length, match.index + raw.length + 2000);
    const owner = identifyAct(before, after, corpus.acts);
    const start = match.index - (owner?.left ?? 0);
    const end = match.index + raw.length + (owner?.right ?? 0);
    const row = {citation: input.slice(start, end), start, end, status: 'review', detail: '', source: null};
    findings.push(row);
    if (listTail.test(after) || /^(sections|ss\.?|§§)$/i.test(match[1])) {
      row.detail = 'Grouped references need individual review. Enter each section with its Act title.'; continue;
    }
    if (/^(?:\.\d|\s*\()/.test(after) && !/^\s*\(UK\)/i.test(after)) {
      row.detail = 'Additional pinpoint notation needs manual review.'; continue;
    }
    if (!owner || /^\s*\((?:Cth|NSW|Vic|Qld|NZ|WA|SA|Tas|ACT|NT)\)/i.test(input.slice(end))) {
      row.detail = 'Act or jurisdiction unresolved. For Australian Acts include the jurisdiction, e.g. (NSW), beside the title and year.'; continue;
    }
    const {act} = owner;
    const number = match[2].toUpperCase();
    const parts = [...match[3].matchAll(/\(\s*([a-z0-9]+)\s*\)/gi)].map(m => m[1].toLowerCase());
    const section = act.sections[number];
    row.edition = act.edition || corpus.date;
    row.jurisdiction = act.jurisdiction || 'UK';
    row.source = sourceUrl(act, corpus.date);
    if (!section) {
      row.status = 'missing'; row.detail = 'This section number was not found in the indexed body of this Act.'; continue;
    }
    row.source = act.region === 'AU' ? act.base + (section.anchor || '') :
      act.base + '/section/' + number + '/' + corpus.date;
    if (section.inactive) {
      row.detail = 'The register identifies an unused or repealed section. Review its legislative history.'; continue;
    }
    if (!section.blocks) {
      const quote = associatedQuote(input.slice(Math.max(0,start-2000),start), input.slice(end,end+2000));
      row.heading = section.heading;
      row.quote = quote;
      row.status = parts.length || quote ? 'review' : 'located';
      row.detail = 'The official directory lists this section. Check its wording and subdivisions at the linked source.';
      continue;
    }
    row.heading = section.heading;
    const path = parts.join('-');
    if (path && !Object.hasOwn(section.blocks, path)) {
      row.detail = 'The section is indexed, but this subdivision could not be located. Inspect the official structure.'; continue;
    }
    const lines = Object.entries(section.blocks)
      .filter(([key]) => !path || key === path || key.startsWith(path + '-'))
      .flatMap(([, values]) => values);
    if (!lines.some(line => /[a-z]{2}/i.test(line)) || /^\W*repealed\W*$/i.test(section.heading)) {
      row.detail = 'The source contains a placeholder or no substantive indexed wording. Check its status.'; continue;
    }
    const quote = associatedQuote(input.slice(Math.max(0,start-2000),start), input.slice(end,end+2000));
    row.quote = quote;
    const needle = quote && normalize(quote);
    const quotedWords = needle && new RegExp('(?<![\\p{L}\\p{N}])' + escape(needle) + '(?![\\p{L}\\p{N}])', 'u');
    const found = quotedWords && lines.find(line => quotedWords.test(normalize(line)));
    row.excerpt = (found || lines.find(line => line.trim()) || '').slice(0, 900);
    if (quote) {
      row.status = found ? 'quote' : section.excerptOnly ? 'review' : 'mismatch';
      row.detail = found ? 'The quoted wording occurs in this provision.' :
        section.excerptOnly ? 'This quotation was not located in the available excerpts. Check the complete official text.' :
        'The quoted wording was not found as a continuous passage in one indexed text block. Compare the source for edits or omissions.';
    } else {
      row.status = 'located'; row.detail = 'Reference located. Review the legal claim against the official text.';
    }
  }
  // Surface named Acts even when the author omitted a section number.
  const titles = /\b(?:[A-Z][\w’'-]*[ \t]+(?:(?:of|the|and|for)[ \t]+)?){1,8}Act[ \t]+\d{4}\b/g;
  for (const match of input.matchAll(titles)) {
    const title = match[0].replace(/^(?:(?:Under|See|The|In|Per|Compare)\s+)+/i, '');
    const titleEnd = match.index + match[0].length;
    const start = titleEnd - title.length;
    const qualifier = input.slice(titleEnd).match(/^\s*\(([A-Za-z .]+)\)/)?.[0] || '';
    const end = titleEnd + qualifier.length;
    if (findings.some(row => start < row.end && end > row.start)) continue;
    const adjacent = findings.find(row => row.status === 'review' && !row.source &&
      ((row.end <= start && /^\s*(?:(?:of|under)\s+)?(?:the\s+)?$/i.test(input.slice(row.end,start))) ||
       (row.start >= end && /^(?:\s*\([A-Za-z.]+\))?[, \t]*$/.test(input.slice(end,row.start)))));
    if (adjacent) {
      adjacent.start = Math.min(start, adjacent.start);
      adjacent.end = Math.max(end, adjacent.end);
      adjacent.citation = input.slice(adjacent.start, adjacent.end);
      continue;
    }
    const citation = input.slice(start, end);
    const act = corpus.acts.find(item => item.region !== 'CN' &&
      new RegExp('^'+titlePattern(item,escape(item.title))+'$','i').test(citation));
    findings.push({citation, start, end, status: 'review',
      edition: act && (act.edition || corpus.date), jurisdiction: act && (act.jurisdiction || 'UK'),
      source: act ? sourceUrl(act, corpus.date) : null,
      detail: act ? 'This Act is indexed. Supply an explicit section number to check a provision.' :
        'This Act title and year could not be resolved in this library. Check the jurisdiction, name and year.'});
  }
  findings.sort((a,b) => a.start - b.start);
  return findings.some(f=>f.jurisdiction && f.jurisdiction!=='UK') ?
    {ukSnapshot:corpus.date, findings} : {snapshot:corpus.date, findings};
}
