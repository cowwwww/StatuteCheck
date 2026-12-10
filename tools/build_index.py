"""Build a dated, section-level index from official UK legislation XML.

Usage: python3 tools/build_index.py YYYY-MM-DD
Requires Python 3.9+ and curl. Replaces the index only after all sources parse.
"""
import datetime
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
import xml.etree.ElementTree as ET

ACTS = {
    "2015/15": "Consumer Rights Act 2015",
    "2010/15": "Equality Act 2010",
    "1968/60": "Theft Act 1968",
    "2006/35": "Fraud Act 2006",
}
NS = "{http://www.legislation.gov.uk/namespaces/legislation}"
OUT = Path(__file__).resolve().parents[1] / "data" / "statutes.json"


def index_act(code, title, date):
    base = "https://www.legislation.gov.uk/ukpga/" + code
    url = f"{base}/{date}/data.xml"
    raw = subprocess.check_output(["curl", "--fail", "--silent", "--show-error",
                                   "--location", "--retry", "2", "--max-time", "120", url])
    root = ET.fromstring(raw)
    actual = root.findtext(".//{http://purl.org/dc/elements/1.1/}title")
    if actual != title:
        raise ValueError(f"Expected {title}, received {actual}")
    body = root.find(f"{NS}Primary/{NS}Body")
    if body is None:
        raise ValueError(f"No primary body in {title}")
    entries = {}
    parents = {child: parent for parent in body.iter() for child in parent}
    for provision in body.iter(NS + "P1"):
        key = provision.get("id", "")
        if not re.fullmatch(r"section-[0-9A-Za-z]+", key):
            continue
        number = key[8:].upper()
        heading = parents[provision].find(NS + "Title")
        label = "".join(heading.itertext()).strip() if heading is not None else ""
        blocks = {}
        def collect(node, path):
            node_id = node.get("id", "")
            if node_id.startswith(key + "-"):
                path = node_id[len(key)+1:].lower()
                blocks.setdefault(path, [])
            if node.tag == NS + "Text":
                line = " ".join("".join(node.itertext()).split())
                if line:
                    blocks.setdefault(path, []).append(line)
                return
            for child in node:
                collect(child, path)
        collect(provision, "")
        if number in entries:
            raise ValueError(f"Duplicate section {number} in {title}")
        entries[number] = {"heading": label, "blocks": blocks}
    if len(entries) < 10:
        raise ValueError(f"Incomplete statute: {title}")
    return dict(title=title, base=base, xml=url, sha256=hashlib.sha256(raw).hexdigest(),
                sections=entries)


if __name__ == "__main__":
    date = datetime.date.fromisoformat(sys.argv[1]).isoformat()
    acts = [index_act(code, title, date) for code, title in ACTS.items()]
    temp = OUT.with_suffix(".tmp")
    temp.write_text(json.dumps({"date": date, "acts": acts}, ensure_ascii=False,
                               separators=(",", ":")), encoding="utf-8")
    temp.replace(OUT)
    print([(act["title"], len(act["sections"])) for act in acts])
