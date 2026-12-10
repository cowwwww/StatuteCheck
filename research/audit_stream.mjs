// Input is the unmodified prediction strings. Persist offsets and labels only.
import fs from 'node:fs';
import {audit, corpus} from './baseline.mjs';

const predictions = JSON.parse(fs.readFileSync(0, 'utf8'));
const outputs = predictions.map(text => audit(text, corpus).findings.map(row => ({
  citation: row.citation, start: row.start, status: row.status,
  quote: row.quote ?? null, jurisdiction: row.jurisdiction ?? null,
})));
process.stdout.write(JSON.stringify(outputs));
