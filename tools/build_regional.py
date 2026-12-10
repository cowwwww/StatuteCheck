"""Build AU locator and mainland China article indexes using lxml and pypdf.

Usage: python tools/build_regional.py CACHE_DIR
Downloads source files into CACHE_DIR if absent. Source revisions and file hashes
are recorded in the output. Review source changes before publishing a rebuild.
"""
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path
from lxml import html
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
CACHE = Path(sys.argv[1])
CACHE.mkdir(parents=True, exist_ok=True)
SOURCES = {
    'NSW': ('https://legislation.nsw.gov.au/view/whole/pdf/inforce/2025-12-05/act-2005-077', '2025-12-05'),
    'ACT': ('https://www.legislation.act.gov.au/DownloadFile/a/2002-40/current/PDF/2002-40.PDF', '2026-05-16 · R77'),
    'QLD': ('https://www.legislation.qld.gov.au/view/whole/html/inforce/2026-09-30/act-2005-055', '2026-09-30'),
    'TAS': ('https://www.legislation.tas.gov.au/view/whole/html/inforce/2026-12-10/act-2005-073', '2026-12-10'),
    'WA': ('https://www.legislation.wa.gov.au/legislation/prod/filestore.nsf/FileURL/mrdoc_602.htm/%24FILE/Defamation%20Act%202005%20-%20%5B00-a0-10%5D.html', '2006-01-01 · 00-a0-10'),
    'SA': ('https://www.legislation.sa.gov.au/_legislation-documents/lz/c/a/defamation-act-2005/current/2005.50.auth.pdf','2025-12-15'),
    'VIC': ('https://content.legislation.vic.gov.au/sites/default/files/2024-09/05-75aa006-authorised.pdf', '2024-09-11 · v006'),
    'NT': ('https://legislation.nt.gov.au/api/sitecore/Act/PDF?id=11761', '2025-08-11'),
    'CIVIL': ('https://www.weihai.gov.cn/attach/0/03210cf33aac4aa0a218fb4236187d68.pdf', '2020-05-28'),
    'PIPL': ('https://www.cac.gov.cn/2021-08/20/c_1631050028355286.htm','2021-08-20'),
    'PRCC': ('https://www.xjbh.gov.cn/xjbhx/c109938/202104/7626afbf5a4045f4b838226358c1a920.shtml','2013-10-25'),
}
ZH = {'CIVIL': ('民法典', 1260), 'PIPL': ('个人信息保护法', 74), 'PRCC': ('消费者权益保护法', 63)}
NUMBERS = '零一二三四五六七八九'
ORDINAL = r'第([一二三四五六七八九十百千零]+)条'
SPACES = re.compile(r'\s+')


def numeral(s):
    total = digit = 0
    for ch in s:
        if ch in NUMBERS:
            digit = NUMBERS.index(ch)
        else:
            total += (digit or 1) * {'十':10, '百':100, '千':1000}[ch]
            digit = 0
    return total + digit


def articles(key, path):
    if key == 'CIVIL':
        lines = ((page, line.strip()) for page, pdf in enumerate(PdfReader(path).pages, 1)
                 for line in pdf.extract_text().splitlines())
    else:
        doc = html.fromstring(path.read_text(encoding='utf-8'))
        container = doc.get_element_by_id('BodyLabel' if key == 'PIPL' else 'content')
        lines = ((None, p.text_content().strip()) for p in container.xpath('.//p'))
    sections = {}
    current = None
    for page, line in lines:
        if not line or line.isdigit() or re.match(r'^第[一二三四五六七八九十百千零]+(?:编|分编|章|节)\s', line) or line == '附则':
            continue
        m = re.match(ORDINAL + r'(?:\s+|$)', line)
        if m:
            n = numeral(m[1])
            if n != len(sections)+1:
                raise ValueError(f'{key}: unexpected article {n}')
            current = {'blocks': {'': []}}
            sections[str(n)] = current
            if page:
                current['anchor'] = f'#page={page}'
            line = line[m.end():].strip()
        if current and line:
            current['blocks'][''].append(line)
    assert len(sections) == ZH[key][1]
    for v in sections.values():
        chunks = v['blocks']['']
        assert chunks
        if key == 'CIVIL':
            v['blocks'][''] = [re.sub(r'\s+', '', ''.join(chunks))]
    return sections


def bookmarks(path, key):
    pdf = PdfReader(path)
    sections = {}
    def visit(items):
        for item in items:
            if isinstance(item,list):
                visit(item)
                continue
            match = re.match(r'^(\d+[A-Z]*)[\s—]+(.+)', item.title)
            if match:
                n, title = match.groups()
                if n in sections:
                    continue  # A schedule can reuse a main-body number.
                sections[n] = {'heading': title, 'anchor': '#page='+str(pdf.get_destination_page_number(item)+1)}
    # Only statutory Parts. Endnotes and schedules have their own numbering.
    for i, node in enumerate(pdf.outline[:-1]):
        if not isinstance(node,list) and node.title.startswith('Part ') and isinstance(pdf.outline[i+1],list):
            visit(pdf.outline[i+1])
    if key == 'SA':
        # The register nests schedule entries within the last Part's PDF outline.
        sections = {k:v for k,v in sections.items() if int(re.match(r'\d+',k)[0]) <= 42}
    return sections


def html_sections(key, path):
    doc = html.fromstring(path.read_bytes())
    selector = 'Heading5-P' if key == 'WA' else 'HeadingParagraph'
    sections = {}
    for head in doc.xpath('//p[@class=$cls]', cls=selector):
        anchors = head.xpath('.//a/@name')
        if not anchors:
            continue
        if key == 'WA':
            m = re.match(r'(\d+[A-Z]*)\.(.*)', head.text_content().strip(), re.S)
            anchor = anchors[0]
        elif key == 'TAS':
            m = re.fullmatch(r'GS(\d+[A-Z]*)@EN',anchors[0])
            anchor = anchors[0]
        else:
            m = re.fullmatch(r'sec\.(\d+[A-Z]*)',anchors[0])
            anchor = anchors[0]
        if not m:
            continue
        n = m[1]
        title = (m[2] if key == 'WA' else re.sub(r'^'+n+r'[.\s]*','',head.text_content())).strip()
        section = {'heading': title, 'anchor':'#'+anchor}
        if re.fullmatch(r'Section number not used|\(?Repealed\)?', title,re.I):
            section['inactive'] = True
        # Capture isolated, continuous statutory text blocks. Other text and
        # subdivisions remain reviewable via the register rather than inferred.
        lines = []
        subdivisions = {}
        current = None
        for sib in head.itersiblings():
            cls = sib.get('class','')
            if key == 'WA' and cls in ('Subsection-P','Indenta-P','Indentb-P','Indentc-P'):
                line = sib.text_content()
                match = re.match(r'^\s*\((\d+[a-zA-Z]*)\)',line)
                if match:
                    current = match[1].lower()
                if current:
                    subdivisions.setdefault(current, []).append(line)
                lines.append(line)
            elif key != 'WA' and cls == 'FlatParagraph':
                for note in sib.xpath('.//*[contains(@class,"note") or contains(@class,"History")]'):
                    note.drop_tree()
                for sub in sib.xpath('./blockquote[@class="Paragraph"]'):
                    txt = sub.text_content().strip()
                    match = re.match(r'^\((\d+[a-zA-Z]*)\)',txt)
                    if match:
                        subdivisions.setdefault(match[1].lower(), []).append(txt)
                lines.append(sib.text_content())
            else:
                break
        if lines:
            section['blocks'] = {'': [SPACES.sub(' ',s).strip() for s in lines]}
            section['blocks'].update({k:[SPACES.sub(' ',v).strip() for v in vs]
                                      for k,vs in subdivisions.items()})
            section['excerptOnly'] = True
        assert n not in sections
        sections[n] = section
    return sections


def build():
    output = ROOT/'data/regions.json'
    previous = {(act['base'],act['edition']): act.get('sha256') for act in
                (json.loads(output.read_text()) if output.exists() else [])}
    toc = json.loads((ROOT/'tools/sources/register-pages.json').read_text())
    acts = []
    for key,(url,version) in SOURCES.items():
        act = {'region':'CN' if key in ZH else 'AU','jurisdiction':'CN' if key in ZH else key,
               'base':url, 'edition':version}
        if key in toc:
            act['sections'] = {n:{'anchor':f'#page={page}'} for n,page in toc[key].items()}
            if key == 'NSW':
                act['sections']['48']['inactive'] = True
        else:
            path = CACHE / key
            if not path.exists():
                subprocess.run(['curl','-fsSL','--retry','2','--max-time','90',url,'-o',str(path)],check=True)
            act['sha256'] = hashlib.sha256(path.read_bytes()).hexdigest()
            expected = previous.get((url,version))
            if expected and expected != act['sha256']:
                raise ValueError(f'{key}: source changed. Verify the official edition and update the manifest.')
            if key in ZH:
                act['sections'] = articles(key,path)
            elif key in ('VIC','NT','SA'):
                act['sections'] = bookmarks(path,key)
            else:
                act['sections'] = html_sections(key,path)
        if key in ZH:
            act['alias'] = ZH[key][0]
            act['title'] = '中华人民共和国'+act['alias']
        else:
            act['title'] = {'NT':'Defamation Act 2006','ACT':'Civil Law (Wrongs) Act 2002'}.get(key,'Defamation Act 2005')
        if len(act['sections']) < 30:
            raise ValueError(f'Incomplete register for {key}')
        acts.append(act)
    (ROOT/'data/regions.json').write_text(json.dumps(acts,ensure_ascii=False,separators=(',',':'))+'\n')
    print([(a['jurisdiction'],len(a['sections'])) for a in acts])


if __name__ == '__main__':
    build()
