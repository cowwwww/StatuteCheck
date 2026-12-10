"""Rebuild the quotation challenge without importing the verifier or its data.
python build_quotes.py cases.html court-code.html newspaper-code.html ; Python 3 standard library
"""
import hashlib
import html
import json
from pathlib import Path
import re
import sys
import unicodedata


OUT = Path(__file__).resolve().parent / 'data'
SPC = 'https://www.court.gov.cn/zixun/xiangqing/386521.html'
REFERENCE = ['https://www.court.gov.cn/zixun/xiangqing/233181.html',
             'https://paper.people.com.cn/rmrbwap/html/2020-06/02/nw.D110000renmrb_20200602_1-15.htm']
NUM = '一二三四五六七八九十百千零〇'
ART = rf'第([{NUM}]+)条'
def numeral(s):
    total = pending = 0
    for c in s:
        if c in '十百千':
            total += (pending or 1) * {'十':10,'百':100,'千':1000}[c]
            pending = 0
        else:
            pending = '零一二三四五六七八九'.index(c.replace('〇','零'))
    return total + pending

def compact(s):
    return ''.join(unicodedata.normalize('NFKC',s).split())

def reference_articles(path):
    result = {}
    text = re.sub(r'</p>|<br\s*/?>', '\n', path.read_text(), flags=re.I)
    for paragraph in text.splitlines():
        line = html.unescape(re.sub('<[^>]+>','',paragraph)).strip()
        match = re.match(ART+r'\s+',line)
        if match:
            number = numeral(match[1])
            if number != len(result)+1:
                raise ValueError(f'Out of sequence at {number}')
            result[number] = ''
            line = line[match.end():]
        if result:
            result[len(result)] += compact(line)
    if len(result) != 1260:
        raise ValueError(f'Expected 1260 article headings, extracted {len(result)}')
    return result

def altered(quote):
    if '不' in quote:
        return quote.replace('不','',1)
    m = re.search('应当|可以|有权|承担',quote)
    return quote[:m.start()]+'不'+quote[m.start():] if m else None

def build(court, *copies):
    references = [reference_articles(path) for path in copies]
    assert len(references) == 2
    blocks = court.read_text().split('（四）民法典条文指引')[1:]
    retained, excluded, seen = [], [], set()
    for block, segment in enumerate(blocks,1):
        passage = html.unescape(re.sub(r'<[^>]+>','',segment.split('<strong>')[0]))
        for m in re.finditer(r'^\s*'+ART+rf'(?:第[{NUM}]+[款项])*\s+([^\n]+)',passage,re.M):
            number = numeral(m[1])
            quote = re.split(r'(?<=[。：])',m[2].strip())[0]
            if number in seen:
                excluded.append([block,number,'duplicate article']); continue
            seen.add(number)
            if not all(compact(quote) in r[number] for r in references):
                excluded.append([block,number,'source discrepancy']); continue
            retained.append(dict(article=number,case=block,quote=quote))
    if len(retained)<2:
        raise ValueError('Insufficient independently supported quotations')
    cases = []
    for i,item in enumerate(retained):
        n, q = item['article'],item['quote']
        choices = retained[i+1:]+retained[:i]
        foil = next(v['article'] for v in choices if all(compact(q) not in r[v['article']] for r in references))
        variants = [('original',n,q,True),('wrong-article',foil,q,False)]
        edit = altered(q)
        if edit and all(compact(edit) not in r[n] for r in references):
            variants.append(('one-character-edit',n,edit,False))
        for transform,target,words,label in variants:
            for style,connector in [('compact','规定：'),('discourse','的相关原文如下：')]:
                cases.append(dict(id=f'{n}-{transform}-{style}',case=item['case'],origin=n,article=target,
                                  style=style,transform=transform,supported=label,quote=words,
                                  input=f'《民法典》第{target}条{connector}“{words}”'))
    output = dict(source=SPC, reference=REFERENCE, sourceSHA256=hashlib.sha256(court.read_bytes()).hexdigest(),
                  referenceSHA256=[hashlib.sha256(p.read_bytes()).hexdigest() for p in copies], blocks=len(blocks),
                  excluded=excluded, retained=retained, cases=cases)
    (OUT/'quotations.json').write_text(json.dumps(output,ensure_ascii=False,indent=2)+'\n')
    print(len(retained),'article families;',len(cases),'variant inputs;',len(excluded),'exclusions')

if __name__ == '__main__':
    build(*map(Path,sys.argv[1:]))
