import type { PDFPageProxy } from 'pdfjs-dist';
import type { Worker as OcrWorker } from 'tesseract.js';
import { MAX_DOCUMENT_BYTES, MAX_DOCUMENT_PAGES, MAX_DOCUMENT_TEXT } from './interview-documents';

export class DocumentReadIssue extends Error {}

function documentFileIssue(file: File) {
  if (/\.doc$/i.test(file.name)) return 'Enregistrez ce document Word au format .docx.';
  if (!/\.(pdf|docx)$/i.test(file.name)) return 'Sélectionnez un fichier PDF ou Word (.docx).';
  if (!file.size) return 'Le fichier est vide.';
  if (file.size > MAX_DOCUMENT_BYTES) return 'Le fichier dépasse 15 Mo.';
  return '';
}

async function startOcr() {
  const { createWorker, OEM, PSM } = await import('tesseract.js');
  const worker = await new Promise<OcrWorker>((resolve, reject) => {
    void createWorker('fra', OEM.LSTM_ONLY, {
      langPath: new URL('/interview-ocr', location.origin).href,
      workerPath: new URL('tesseract.js/dist/worker.min.js', import.meta.url).href,
      corePath: new URL('tesseract.js-core/tesseract-core-lstm.wasm.js', import.meta.url).href,
      workerBlobURL: false,
      errorHandler: (issue: unknown) => reject(new Error(String(issue))),
    }).then(resolve, reject);
  });
  try {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO });
    return worker;
  } catch (issue) {
    await worker.terminate();
    throw issue;
  }
}

async function recognizePage(page: PDFPageProxy, worker: OcrWorker) {
  const size = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: Math.min(2.5, 2300 / Math.max(size.width, size.height)) });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  try {
    await page.render({ canvas, viewport }).promise;
    return (await worker.recognize(canvas)).data.text.trim();
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

async function pdfText(data: ArrayBuffer, onProgress: (message: string) => void) {
  const { getDocument, GlobalWorkerOptions } = await import('pdfjs-dist');
  GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href;
  const task = getDocument({ data, stopAtErrors: true });
  let ocr: Promise<OcrWorker> | undefined;
  try {
    const pdf = await task.promise;
    if (pdf.numPages > MAX_DOCUMENT_PAGES) {
      throw new DocumentReadIssue('Le PDF dépasse ' + MAX_DOCUMENT_PAGES + ' pages. Divisez-le en plusieurs fichiers.');
    }
    const pages = [];
    const unreadable = [];
    for (let number = 1; number <= pdf.numPages; number++) {
      onProgress('Lecture de la page ' + number + ' / ' + pdf.numPages);
      const page = await pdf.getPage(number);
      try {
        const [content, annotations] = await Promise.all([page.getTextContent(), page.getAnnotations()]);
        const fields = annotations.flatMap(field => {
          if (field.subtype !== 'Widget' || field.pushButton) return [];
          const label = String(field.alternativeText || field.fieldName || '').trim();
          const values: unknown[] = Array.isArray(field.fieldValue) ? field.fieldValue : [field.fieldValue];
          const value = values.filter((item): item is string => typeof item === 'string' && !!item.trim() && item !== 'Off').join(', ');
          if (!value) return [];
          if (field.checkBox && field.exportValue && field.exportValue !== value) return [];
          if (field.radioButton && field.buttonValue && field.buttonValue !== value) return [];
          return [label ? label + ' : ' + value : value];
        });
        let body = content.items.map(item => 'str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : '').join('').trim();
        if ((body.match(/\p{L}/gu)?.length ?? 0) < 60 && !fields.length) {
          onProgress('Reconnaissance du texte de la page ' + number + ' / ' + pdf.numPages);
          try {
            ocr ??= startOcr();
            body = await recognizePage(page, await ocr) || body;
          } catch {
            unreadable.push(number);
          }
        }
        const combined = [body, ...new Set(fields)].filter(Boolean).join('\n');
        if (combined) pages.push('Page ' + number + '\n' + combined);
        else if (!unreadable.includes(number)) unreadable.push(number);
      } finally {
        page.cleanup();
      }
    }
    return {
      text: pages.join('\n\n'),
      warning: unreadable.length ? 'Texte impossible à lire sur les pages suivantes : ' + unreadable.join(', ') + '.' : '',
    };
  } finally {
    await task.destroy();
    if (ocr) await ocr.then(worker => worker.terminate(), () => undefined);
  }
}

export async function readInterviewDocument(file: File, onProgress: (message: string) => void) {
  const issue = documentFileIssue(file);
  if (issue) throw new DocumentReadIssue(issue);
  const data = await file.arrayBuffer();
  let result: { text: string; warning: string };
  if (/\.pdf$/i.test(file.name)) {
    result = await pdfText(data, onProgress);
  } else {
    const { extractRawText } = await import('mammoth');
    const { value, messages } = await extractRawText({ arrayBuffer: data });
    result = { text: value.trim(), warning: messages.length ? 'Certains éléments de mise en forme du document Word peuvent manquer. Vérifiez le texte extrait.' : '' };
  }
  if (!result.text.trim()) throw new DocumentReadIssue('Aucun texte lisible n’a été trouvé dans le fichier.');
  if (result.text.length > MAX_DOCUMENT_TEXT) throw new DocumentReadIssue('Le texte est trop long. Divisez le document en plusieurs fichiers.');
  return result;
}
