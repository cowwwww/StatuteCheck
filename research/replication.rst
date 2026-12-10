Replicating the attribution study
=================================

Use a Git clone containing the project's full history, Node.js 22+ and
Python 3.9+. The evaluator loads the checker, regional parser and both
legal indexes from Git object 65cf1017ba796b803a74b64524b26f9cc0b3b847.
The interactive site uses the current version. The statistical tabulations
and HTML acquisition use the standard libraries.

Controlled studies, offline
---------------------------

Run in the repository root::

    node research/evaluate.mjs
    git diff --exit-code -- research/results/transfer.json research/results/quotations.json
    node --test tests/*.test.mjs

Input files are research/data/defences.csv (six-state heading crosswalk)
and research/data/quotations.json (article families, source digests,
exclusions, derived inputs and reference labels). Every directed comparison
and every quotation prediction is preserved in research/results.

The following commands regenerate the two-source labels and external study.
The acquisition utility checks the original byte digests before accepting
a download. A changed HTML template can change a digest without changing
the legal text. In that case use the original acquisition if available or
document the new source as a new edition and compare the extracted
provisions. Original HTML files and raw benchmark predictions are hosted by
their respective publishers::

    python3 research/acquire.py /tmp/statutecheck-inputs
    python3 -B research/build_quotes.py /tmp/statutecheck-inputs/cases.html /tmp/statutecheck-inputs/court.html /tmp/statutecheck-inputs/newspaper.html
    python3 -B research/external.py /tmp/statutecheck-inputs/GPT4.json /tmp/statutecheck-inputs/GPT-3.5-turbo-0613.json /tmp/statutecheck-inputs/court.html /tmp/statutecheck-inputs/newspaper.html
    node research/evaluate.mjs
    git diff --exit-code -- research/data/quotations.json research/results

External rows include SHA-256 identifiers for the original prediction and
prompt, upstream IDs, checker status counts and per-pair labels with UTF-16
source offsets. Open an upstream prediction file and select its record ID to
recover the original text. Predictions are passed directly to the checker.
The upstream reference is used only by the secondary identity comparison.
The literal reference extractor requires an explicit Civil Code, an article
and a quoted span after at most 24 intervening non-boundary characters and
optional whitespace. The scope of this rule is narrower than an exhaustive
human annotation. The structured quotation baselines use NFKC and strip
whitespace. Trigram containment is the fraction of distinct quote trigrams
found in the named article, irrespective of order.

Denominators and dependence
---------------------------

A transfer collision requires an active entry under the retained number
and a different crosswalk subject. Its denominator is successful active
lookups. A quotation false acceptance is an unsupported span called
supported. Its denominator is all unsupported rows, including abstentions.
Missed support includes both false rejections and abstentions on positives.
Coverage is the share of all rows receiving a quotation decision. Selective
error divides wrong decisions by all decisions and is undefined when none
are made. Reference identity and literal attribution have separate
denominators. External rows are paired by prompt digest. Cloned formats
and transfers sharing a state or subject are dependent.

Publication artifacts
---------------------

The figure uses Matplotlib 3.10.7. With it installed, run
python3 research/figure.py. Open research/index.html via the local HTTP
server described in the project README. The report has an A4 print
stylesheet. In Chromium, save as PDF using CSS page size, background
graphics enabled and browser headers and footers disabled.

The controlled protocol was recorded at 17fa30b. The source acquisition
amendment is at 77b0391. Commits 677cb98 and 0a44306 document the external
and secondary analyses before their respective counts were computed.
