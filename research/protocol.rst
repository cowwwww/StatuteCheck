Study protocol v1
=================

What breaks when a citation is moved?
------------------------------------

Unit of interest: the attribution of a reference or quotation to a particular statutory provision. The outcome is evidence for that attribution at a stated edition. Whether the provision supports an entire legal argument is a separate question.

Freeze the benchmark construction and scoring rules before computing aggregate results. This repository records a development protocol; its author had already inspected the statutes and built the checker. No formal preregistration or blinded human annotation took place.

A. Cross-state reference substitution
-------------------------------------

Sampling frame: all active numbered provisions in Part 4 Division 2 of the September 2023 PCC Model Defamation Provisions. Include the savings-of-defences clause. Exclude clause 33, marked repealed in that edition. Include all six Australian states, whose statutes have the same short title and year. The territories use differently named Acts and fall outside this controlled comparison.

Map each model subject to the dedicated section heading in each state's indexed edition. An empty mapping means no dedicated counterpart was identified in this division; it says nothing about other defences available at common law. Read numbers from the source directories and record the source link per state. The unit of correspondence is the statutory heading's subject, not equivalence of the operative legal tests.

For each mapped source provision, substitute every other state while retaining the source number. Hold the subject fixed. Classify the result as same subject, another numbered provision, or no active indexed entry. Separately record whether the destination has a dedicated counterpart elsewhere. Primary outcome: the proportion of active number hits that refer to another subject. Secondary: report all ordered state pairs, the numerator and denominator when each state is omitted, and unchanged-number controls. Enumerate the finite design without a population confidence interval. Directions and topics are dependent. Do not treat individual trips through the crosswalk as independent draws.

B. Cross-publication quotation check
------------------------------------

Use every numbered article lead line in the statutory-guidance blocks of the Supreme People's Court's second collection of Civil Code implementation cases. Retain the first occurrence per article. Take the first sentence, or introductory clause ending in a full-width colon, and record its case block. Validate positive text and negative absence against an independently hosted official copy of the same enactment. Publish exclusions. Gold construction must not call StatuteCheck or read its index. Store only statutory extracts and metadata; no litigant narratives.

For every eligible article construct (1) the source quote, (2) a foil assigned to the first different article in cyclic sample order for which the quote is absent, and (3) a near-verbatim edit, removing the first 不 if present or inserting 不 immediately before the first 应当, 可以, 有权, or 承担. Skip the edit if the rule cannot apply or the edited text occurs in the independent reference. These are literal attribution tasks; the edit is not claimed always to reverse the meaning. Use both the compact template and a discourse wrapper introducing the quote via 相关原文如下. Report the two formats separately.

Comparators: accept an existing article number; exact quotation lookup anywhere in the Civil Code; article-scoped character-trigram containment at a prespecified 0.80 threshold (also report 0.60 and 0.95 sensitivity); and the frozen browser checker at 65cf101. Give the offline matching baselines the structured article and quotation fields; the browser must extract them from input. Only quote/mismatch make a browser decision. A located article or an unrecognised quote is an abstention. Count false acceptance among all negative examples, missed positive support among all positives, decision coverage, and errors among decisions. Preserve each row and prediction, including extraction failures.

Report paired comparisons and leave-one-case-block-out ranges as sensitivity descriptions. The blocks come from one purposively chosen publication, so such ranges are not population uncertainty intervals. Never interpret any result here as the prevalence of fabricated citations in real AI output.

Sources
-------

* PCC official model, Part 4 Division 2: https://pcc.gov.au/uniform/2023/pcc-584-d05b.pdf
* Court-selected statutory passages: https://www.court.gov.cn/zixun/xiangqing/386521.html
* Independent reference copy: https://www.fxhz.gov.cn/hzq/file/2022-04-26/1650939952663ff8080818030968f409018063b07e172064.pdf
* System index provenance and each state's edition: ../data/regions.json

Acquisition amendment (before scoring the quotation experiment)
--------------------------------------------------------------

The planned reference PDF was large and the first transfer was truncated.
Use instead the Supreme People's Court's full 2020 enactment
(https://www.court.gov.cn/zixun/xiangqing/233181.html) and the People's Daily
republication (https://paper.people.com.cn/rmrbwap/html/2020-06/02/nw.D110000renmrb_20200602_1-15.htm).
Require agreement of both publications for each assigned label. Neither is the
Weihai PDF used to build the system index. This change concerns source acquisition;
the aggregate Australian transfer counts had already been computed.

C. External benchmark audit (exploratory extension)
--------------------------------------------------

After A and B, and before inspecting prediction counts, add an external test
on previously published model answers. Use every record in LawBench task 3-2
(scenario-based article prediction), zero-shot GPT4 and GPT-3.5-turbo-0613,
at revision e30981bb3ff54c41571f222e0b23e92d27375388. These two releases
answer the same benchmark questions. Run the frozen checker on the untouched
prediction field. Report the full denominator for finding any review signal
and for making a literal quotation decision. Separately seek explicit Civil
Code article / quoted-text pairs in the raw predictions with a documented
reference extractor. Compare their literal attribution against both independent
2020 copies used in B. Report agreement, abstentions and coverage, plus
counts for each model. Describe recognised non-verbatim language as a literal
mismatch only. Answers outside those eligibility rules remain unlabelled.
Comparison concerns historical benchmark answers and cannot estimate the
frequency of hallucinations in present-day legal practice. Release record IDs,
hashes and derived labels; keep original predictions in the upstream release.

External secondary analysis (specified after viewing the initial coverage
totals). The five eligible Civil Code quote pairs leave the scope of the
public dataset largely unexamined. Compare the explicit statute and article in
each model answer with the upstream reference across all statutes. Retain
only records with a single distinct title/number pair on both sides. Require
book-title brackets, remove a leading 中华人民共和国 for comparison and
normalise Chinese or Arabic numerals. Exclude article-suffix or grouped
references rather than collapsing them. Compare both model releases on their
common set of eligible prompts. Differences from the supplied reference are
reference disagreements, not independently adjudicated legal errors.
