"""Score the pinned LawBench release on raw outputs and publish derived data only."""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import re
import subprocess
from build_quotes import NUM, compact, numeral, reference_articles

HERE = Path(__file__).resolve().parent
REV = 'e30981bb3ff54c41571f222e0b23e92d27375388'
MODELS = ['GPT4', 'GPT-3.5-turbo-0613']
# Reference extractor sees only an explicit named Civil Code, an article and
# one quoted span. Stop across clauses, a different article, or a new title.
PIN = re.compile(r'(?:《(?:中华人民共和国)?民法典》|(?:中华人民共和国)?民法典)\s*(?:的\s*)?'
                 rf'第\s*([0-9{NUM}]+)\s*条')
QUOTE = re.compile(r'^[^第《。；;“「"\n]{0,24}\s*(?:“([^”\n]+)”|「([^」\n]+)」|"([^"\n]+)")')


ARTICLE = rf'第\s*([0-9{NUM}]+)\s*条'
FULL = re.compile(r'《([^《》\n]{1,100})》\s*(?:的\s*)?' + ARTICLE)
GROUP = re.compile(rf'^\s*(?:之[{NUM}0-9]|[、至到—–-]\s*第?[{NUM}0-9])')


def identity(raw):
    text = compact(raw)
    pairs = set()
    matches = list(FULL.finditer(text))
    if len(matches) != len(re.findall(ARTICLE,text)) or re.search(rf'第[{NUM}0-9]+[、至到—–-]第?[{NUM}0-9]+条', text):
        return None
    for m in matches:
        if GROUP.match(text[m.end():]):
            return None
        number = int(m[2]) if m[2].isdigit() else numeral(m[2])
        title = m[1].removeprefix('中华人民共和国')
        pairs.add((title,number))
    return next(iter(pairs)) if len(pairs) == 1 else None


def compare_identity(answer, ref):
    pred = identity(answer)
    target = identity(ref)
    if pred is None or target is None:
        return 'unresolved'
    if pred == target:
        return 'same'
    return 'different number' if pred[0] == target[0] else 'different title'


def digest(data):
    return hashlib.sha256(data).hexdigest()


def score_model(path, model, books):
    raw = path.read_bytes()
    dataset = json.loads(raw)
    predictions = [rec['prediction'] for rec in dataset.values()]
    proc = subprocess.run(['node', str(HERE/'audit_stream.mjs')], input=json.dumps(predictions),
                          capture_output=True, text=True, check=True)
    outputs = json.loads(proc.stdout)
    assert len(outputs) == len(dataset)
    rows = []
    for (record_id, rec), output in zip(dataset.items(), outputs):
        text = rec['prediction']
        pairs = []
        for pin in PIN.finditer(text):
            quoted = QUOTE.match(text[pin.end():])
            if not quoted:
                continue
            literal = next(q for q in quoted.groups() if q is not None)
            number = int(pin[1]) if pin[1].isdigit() else numeral(pin[1])
            labels = [compact(literal) in book.get(number, '') for book in books]
            # JS offsets count UTF-16 code units.
            start = len(text[:pin.start()].encode('utf-16-le')) // 2
            end = len(text[:pin.end()].encode('utf-16-le')) // 2
            findings = [f for f in output if start <= f['start'] < end and
                        f['jurisdiction'] == 'CN' and f['quote'] == literal and
                        f['status'] in ('quote', 'mismatch')]
            pairs.append(dict(article=number, offset=start, quoteSHA256=digest(literal.encode()),
                              gold=labels[0] if labels[0] == labels[1] else None,
                              prediction=findings[0]['status'] == 'quote' if len(findings)==1 else None))
        rows.append(dict(id=record_id, referenceIdentity=compare_identity(text, rec['refr']), predictionSHA256=digest(text.encode()),
                         promptSHA256=digest(json.dumps(rec['origin_prompt'], ensure_ascii=False,
                                                       sort_keys=True).encode()),
                         statuses=dict(Counter(f['status'] for f in output)), pairs=pairs))
    return dict(model=model, upstream=f'https://raw.githubusercontent.com/open-compass/LawBench/{REV}/predictions/zero_shot/{model}/3-2.json',
                sha256=digest(raw), rows=rows, summary=summarize(rows))


def summarize(rows):
    pairs = [p for r in rows for p in r['pairs']]
    labelled = [p for p in pairs if p['gold'] is not None]
    decided = [p for p in labelled if p['prediction'] is not None]
    return dict(referenceIdentity=dict(Counter(r['referenceIdentity'] for r in rows)), answers=len(rows), anyFinding=sum(bool(r['statuses']) for r in rows),
                anyLiteralDecision=sum(any(k in r['statuses'] for k in ('quote','mismatch')) for r in rows),
                eligibleAnswers=sum(bool(r['pairs']) for r in rows), pairs=len(pairs), labelled=len(labelled),
                supported=sum(p['gold'] for p in labelled), decided=len(decided),
                falseAccept=sum(p['prediction'] and not p['gold'] for p in decided),
                falseReject=sum(not p['prediction'] and p['gold'] for p in decided))


if __name__ == '__main__':
    cmd = argparse.ArgumentParser(description=__doc__)
    cmd.add_argument('gpt4', type=Path)
    cmd.add_argument('gpt35', type=Path)
    cmd.add_argument('references', type=Path, nargs=2)
    args = cmd.parse_args()
    books = list(map(reference_articles, args.references))
    models = [score_model(path, name, books) for path, name in zip([args.gpt4,args.gpt35], MODELS)]
    left, right = [[(r['id'],r['promptSHA256']) for r in m['rows']] for m in models]
    if left != right:
        raise ValueError('Expected the same prompts in both releases')
    paired = Counter()
    for a,b in zip(models[0]['rows'], models[1]['rows']):
        labels = [r['referenceIdentity'] for r in (a,b)]
        if 'unresolved' not in labels:
            paired[' / '.join('same' if v == 'same' else 'different' for v in labels)] += 1
    result = dict(pairedIdentity=dict(paired), task='LawBench 3-2, zero-shot', revision=REV,
                  referenceSHA256=[digest(p.read_bytes()) for p in args.references], models=models)
    (HERE/'results'/'lawbench.json').write_text(json.dumps(result, indent=2)+'\n')
    print(dict(paired))
    for m in models:
        print(m['model'], m['summary'])
