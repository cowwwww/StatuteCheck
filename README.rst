StatuteCheck
============

Check statutory references in AI-generated legal answers against a versioned collection of UK legislation. The reviewer resolves section and subdivision numbers, compares adjacent direct quotations, and links each resolved citation to the official point-in-time text.

`Open the citation checker <https://cowwwww.github.io/StatuteCheck/>`_ · `Read the field guide <https://cowwwww.github.io/StatuteCheck/guide.html>`_

Quick start
-----------

Paste an answer, or select **Load example**, then **Check citations**. Open the evidence under a finding to compare the cited wording. Use **Export JSON** to save findings with their offsets, source URLs and snapshot date. Submitted answers stay in browser memory.

For example, compare an identifiable pinpoint, **Consumer Rights Act 2015, s 9(2)(a)**, with **Consumer Rights Act 2015, s 999**. The first resolves to a provision. The second flags a section number absent from the snapshot. A real section can still be cited in support of an incorrect claim.

Scope
-----

The index contains the main bodies of the Consumer Rights Act 2015, Equality Act 2010, Theft Act 1968 and Fraud Act 2006. The workspace displays the snapshot date and section count. Schedules, case law, applicability, amendments awaiting incorporation and semantic assessment of legal arguments require further review. Use the full Act title and year beside each section. Unknown Acts and unresolved subdivisions produce a review finding. Unrecognised citation syntax may produce no finding.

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

The tests cover nested pinpoints, missing sections, unknown Acts, detached references, quote boundaries and source provenance. Source data contains public sector information licensed under the `Open Government Licence v3.0 <https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/>`_.
