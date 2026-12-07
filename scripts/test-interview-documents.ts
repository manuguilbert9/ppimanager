import assert from 'node:assert/strict';
import { combineDocumentFindings, documentFindingsSchema, documentTextChunks, formatDocumentFinding } from '../src/lib/interview-documents';
import { documentAnalysisRequest, parseDocumentAnalysis } from '../src/ai/interview/document-analysis';
import { interviewDraftSchema } from '../src/lib/interview-draft';

const text = 'Lecture en syllabes avec un guide.';
const readings = combineDocumentFindings([], [
  { category: 'apprentissages', text, sources: ['PIA.docx'] },
  { category: 'apprentissages', text: 'LECTURE EN SYLLABES AVEC UN GUIDE.', sources: ['GEVA-Sco.pdf'] },
  { category: 'besoins', text: 'Lecture sans guide à consolider.', sources: ['GEVA-Sco.pdf'] },
]);
assert.equal(readings.length, 2);
assert.deepEqual(readings[0].sources, ['PIA.docx', 'GEVA-Sco.pdf']);
assert.match(formatDocumentFinding(readings[0]), /PIA\.docx.*GEVA-Sco\.pdf/);
assert.equal(documentFindingsSchema.safeParse([{ category: 'besoins', text: '   ', sources: [] }]).success, false);

const long = 'a'.repeat(12_000) + '\nUne dernière observation.';
assert.equal(documentTextChunks(long).join('\n').replace(/\n+/g, ''), long.replace(/\n+/g, ''));
assert.ok(documentTextChunks(long).length > 1);

const request = documentAnalysisRequest('test-model', text);
assert.equal(request.store, false);
assert.equal(request.input[1].content, text);
const extracted = { findings: [{ category: 'apprentissages', text }] };
const payload = (value: unknown) => ({
  status: 'completed',
  output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(value) }] }],
});
assert.deepEqual(parseDocumentAnalysis(payload(extracted)), extracted.findings);
assert.throws(() => parseDocumentAnalysis(payload({ findings: [{ ...extracted.findings[0], sources: ['inventé'] }] })));

const draft = { version: 1, revision: '17057970-b48c-4c11-b7f0-ea9e3ea33e99', choice: { mode: 'annual' },
  deferred: [], state: { stage: 'questions', narrative: '', question: null } };
assert.ok(interviewDraftSchema.safeParse(draft).success);
assert.deepEqual(interviewDraftSchema.parse({ ...draft, documentFindings: readings }).documentFindings, readings);

console.log('Import documentaire : découpage, extraction, regroupement et brouillon vérifiés.');
