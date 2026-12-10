StatuteCheck
============

Check statutory references in AI-generated legal answers against dated UK, Australian and mainland Chinese sources. The reviewer resolves section and subdivision numbers, compares adjacent direct quotations, and links each resolved citation to the official point-in-time text.

`Open the citation checker <https://cowwwww.github.io/StatuteCheck/>`_ · `Read the field guide <https://cowwwww.github.io/StatuteCheck/guide.html>`_

Research
--------

`Read the empirical study <https://cowwwww.github.io/StatuteCheck/research/>`_ · `Download the paper (PDF) <https://cowwwww.github.io/StatuteCheck/research/report.pdf>`_ · `Reproduce the results <research/replication.rst>`_

When a statutory citation resolves to the wrong evidence compares 340 directed state substitutions, 148 controlled Civil Code inputs and 1,000 archived LawBench answers. The paper reports coverage alongside errors, provides a source-linked crosswalk and distinguishes an absent article from disagreement with a benchmark reference. Results refer to the frozen verifier at commit 65cf101.

Quick start
-----------

Paste an answer, or select **Load example**, then **Check citations**. Open the evidence under a finding to compare the cited wording. Use **Export JSON** to save findings with their offsets, source URLs and snapshot date. Submitted answers stay in browser memory.

For example, compare an identifiable pinpoint, **Consumer Rights Act 2015, s 9(2)(a)**, with **Consumer Rights Act 2015, s 999**. The first resolves to a provision. The second flags a section number absent from the snapshot. A real section can still be cited in support of an incorrect claim.

Scope
-----

The UK index contains the Consumer Rights Act 2015, Equality Act 2010, Theft Act 1968 and Fraud Act 2006. The Australian index covers the Defamation Acts of NSW, Victoria, Queensland, Western Australia, South Australia, Tasmania and the NT, plus the ACT Civil Law (Wrongs) Act. Include the jurisdiction in parentheses. Official section directories support location checks across all eight jurisdictions. Queensland, Tasmania and WA also provide searchable statutory excerpts. For directory entries, quotations and finer pinpoints require source inspection.

The mainland China index covers 1,397 articles of the Civil Code, Personal Information Protection Law and Consumer Rights Protection Law. Chinese citations accept Arabic or Chinese numerals and full or short titles. For example, paste 《民法典》第一千一百六十五条. Editions are listed per statute. The workspace displays the snapshot date and section count. Schedules, case law, applicability, amendments awaiting incorporation and semantic assessment of legal arguments require further review. Use the full Act title and year beside each section. Unknown Acts and unresolved subdivisions produce a review finding. Unrecognised citation syntax may produce no finding.

Implementation
--------------

* **Source ingestion** — A Python standard-library importer retrieves official point-in-time XML from legislation.gov.uk and records the SHA-256 digest of each response. Statutory section and subdivision identifiers define the search boundary.
* **Review engine** — An ECMAScript module resolves explicit references and compares quoted passages inside the cited provision. Matching normalises whitespace, case and typographic quotation marks.
* **Interface** — A static browser application shows evidence alongside findings and exports machine-readable JSON. The deployed app has no runtime dependency on a model or a remote legislation API.

Development
-----------

Serve the repository with Python 3 and open the printed local address::

    python3 -m http.server 8000 --bind 127.0.0.1

Run the regression suite with Node.js 22 or later::

    node --test tests/*.test.mjs

To regenerate the index for a chosen legislative date, run the importer with Python 3.9+ and curl, then rerun the tests and review the source changes before publishing::

    python3 tools/build_index.py 2026-12-10

The tests cover nested pinpoints, missing sections, unknown Acts, detached references, quote boundaries and source provenance. UK source data contains public sector information licensed under the `Open Government Licence v3.0 <https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/>`_.

Regional source maintenance
---------------------------

With Python, curl, lxml and pypdf installed, run
``python3 tools/build_regional.py /path/to/source-cache`` to regenerate
``data/regions.json``. Use a fresh cache to fetch new sources. Review the
published edition, content digest and official register on every update.
The NSW and ACT PDF section-to-page directories are transcribed from the
official tables of contents in the linked editions. Refresh those mappings
when changing the edition. Each regional finding records its own edition.
