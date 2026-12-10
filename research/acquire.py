"""Fetch the exact study inputs into a cache. Validate bytes before use."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from tempfile import NamedTemporaryFile
from urllib.request import Request, urlopen


def sources(root):
    controlled = json.loads((root/'data/quotations.json').read_text())
    yield 'cases.html', controlled['source'], controlled['sourceSHA256']
    for name, url, expected in zip(['court.html','newspaper.html'], controlled['reference'],
                                    controlled['referenceSHA256']):
        yield name, url, expected
    external = json.loads((root/'results/lawbench.json').read_text())
    for model in external['models']:
        yield model['model']+'.json', model['upstream'], model['sha256']


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('cache',type=Path)
    cache = cli.parse_args().cache
    cache.mkdir(parents=True,exist_ok=True)
    for name,url,expected in sources(Path(__file__).resolve().parent):
        dest = cache/name
        if dest.exists() and sha256(dest.read_bytes()).hexdigest() == expected:
            print(name, 'verified in cache')
            continue
        req = Request(url, headers={'User-Agent':'Mozilla/5.0 (StatuteCheck replication)'})
        with urlopen(req, timeout=45) as response:
            data = response.read()
        if sha256(data).hexdigest() != expected:
            raise ValueError(f'{name}: upstream bytes differ from the recorded acquisition at {url}')
        with NamedTemporaryFile(dir=cache,delete=False) as tmp:
            tmp.write(data)
        Path(tmp.name).replace(dest)
        print(name, 'retrieved and verified')


if __name__ == '__main__':
    main()
