import { IngestedPassages } from '../types';

export const OCR_BLOCKED_MSG =
  'This page is a scan with no text\nlayer. Reading it needs the app\nserved locally \u2014 see README.';

export function canOCR(): boolean {
  return location.protocol === 'http:' || location.protocol === 'https:';
}

if (typeof window !== 'undefined' && window.pdfjsLib) {
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js';
}

let ocrWorker: any = null;

/**
 * Initializes or returns cached Tesseract OCR worker.
 */
export async function getOcrWorker(onProgress?: (progress: number) => void): Promise<any> {
  if (ocrWorker) return ocrWorker;
  if (typeof window.Tesseract === 'undefined') {
    throw new Error('tesseract.min.js did not load');
  }

  ocrWorker = await window.Tesseract.createWorker('eng', 1, {
    workerPath: 'vendor/tess/worker.min.js',
    corePath: 'vendor/tess/',
    langPath: 'vendor/tess/',
    gzip: true,
    logger: (m: any) => {
      if (m.status === 'recognizing text' && onProgress) {
        onProgress(Math.round((m.progress || 0) * 100));
      }
    }
  });

  return ocrWorker;
}

/**
 * Renders a PDF page to a canvas and reads text using OCR.
 */
export async function ocrPage(page: any, onProgress?: (pct: number) => void): Promise<string> {
  const worker = await getOcrWorker(onProgress);
  const vp = page.getViewport({ scale: 2 }); // 2x keeps small type legible
  const canvas = document.createElement('canvas');
  canvas.width = vp.width;
  canvas.height = vp.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  const { data } = await worker.recognize(canvas);
  return data.text || '';
}

/**
 * Groups raw OCR text into paragraph blocks.
 */
export function ocrTextToParagraphs(raw: string): string[] {
  const blocks = raw
    .split(/\n\s*\n/)
    .map(b => b.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const merged: string[] = [];
  for (const b of blocks) {
    if (b.length > 45) {
      merged.push(b);
    } else if (merged.length) {
      merged[merged.length - 1] += ' ' + b;
    }
  }

  const out: string[] = [];
  for (const b of merged) {
    const sents = b.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) || [b];
    let buf = '';
    let n = 0;
    for (const sn of sents) {
      buf += sn;
      n++;
      if (n >= 2 && buf.length >= 160) {
        out.push(buf.trim());
        buf = '';
        n = 0;
      }
    }
    if (buf.trim()) {
      if (buf.trim().length < 60 && out.length) {
        out[out.length - 1] += ' ' + buf.trim();
      } else {
        out.push(buf.trim());
      }
    }
  }
  return out.filter(t => t.length > 45);
}

/**
 * Converts PDF text items into coherent paragraphs based on vertical spacing.
 */
export function itemsToParagraphs(items: any[]): string[] {
  const lines: Array<{ y: number; text: string }> = [];

  for (const it of items) {
    const str = it.str;
    if (!str || !str.trim()) continue;
    const y = Math.round(it.transform[5]);
    const last = lines[lines.length - 1];

    if (last && Math.abs(last.y - y) <= 2) {
      last.text += (last.text.endsWith(' ') || str.startsWith(' ')) ? str : ' ' + str;
    } else {
      lines.push({ y, text: str });
    }
  }

  if (!lines.length) return [];

  const gaps: number[] = [];
  for (let i = 1; i < lines.length; i++) {
    gaps.push(Math.abs(lines[i - 1].y - lines[i].y));
  }

  const sorted = [...gaps].sort((a, b) => a - b);
  const lineGap = sorted[Math.floor(sorted.length * 0.3)] || sorted[0] || 12;

  const blocks: string[] = [];
  let cur = lines[0].text;

  for (let i = 1; i < lines.length; i++) {
    const gap = Math.abs(lines[i - 1].y - lines[i].y);
    const prev = cur.trim();
    const next = lines[i].text.trim();

    const wideBreak = gap > lineGap * 1.45;
    const softBreak = gap > lineGap * 1.12 && /[.!?]["')\]]?$/.test(prev) && /^[A-Z"(\[]/.test(next);

    if (wideBreak || softBreak) {
      blocks.push(cur);
      cur = lines[i].text;
    } else {
      cur = /-$/.test(prev) ? prev.replace(/-$/, '') + next : prev + ' ' + next;
    }
  }
  blocks.push(cur);

  const out: string[] = [];
  for (const b of blocks) {
    const text = b.replace(/\s+/g, ' ').trim();
    if (text.length <= 520) {
      out.push(text);
      continue;
    }
    const sents = text.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) || [text];
    let buf = '';
    for (const sn of sents) {
      if ((buf + sn).length > 420 && buf) {
        out.push(buf.trim());
        buf = sn;
      } else {
        buf += sn;
      }
    }
    if (buf.trim()) out.push(buf.trim());
  }

  return out.filter(t => t.length > 45);
}

/**
 * Parses a PDF file and extracts text passages, falling back to OCR if scanned.
 */
export async function ingestPDF(
  file: File,
  onTrace?: (title: string, msg: string, thinking: boolean) => void
): Promise<IngestedPassages> {
  if (!window.pdfjsLib) {
    throw new Error('vendor/pdf.min.js did not load');
  }

  const buf = await file.arrayBuffer();
  const pdf = await window.pdfjsLib.getDocument({ data: buf }).promise;
  const out: IngestedPassages = [];
  let ocrPages = 0;
  let blockedScan = false;

  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const tc = await page.getTextContent();
    let paras = itemsToParagraphs(tc.items);

    if (!paras.length) {
      if (!canOCR()) {
        blockedScan = true;
      } else {
        if (onTrace) onTrace('READING SCANNED PAGE', `Page ${n} has no text layer.\nReading the page itself\u2026`, true);
        try {
          paras = ocrTextToParagraphs(await ocrPage(page, pct => {
            if (onTrace) onTrace('READING SCANNED PAGE', `No text layer found.\nReading the page itself\u2026\n${pct}%`, true);
          }));
          if (paras.length) ocrPages++;
        } catch (err: any) {
          console.error('OCR failed', err);
          if (onTrace) onTrace('OCR UNAVAILABLE', String(err?.message || err).slice(0, 80), false);
        }
      }
    } else {
      if (onTrace) onTrace('READING DOCUMENT', `Page ${n} of ${pdf.numPages}`, true);
    }

    paras.forEach((text, i) => out.push({ page: n, para: i + 1, text }));
  }

  out.ocrPages = ocrPages;
  out.blockedScan = blockedScan;
  return out;
}

/**
 * Ingests plain text or markdown files and assigns synthetic page numbers.
 */
export async function ingestText(file: File): Promise<IngestedPassages> {
  const raw = await file.text();
  const blocks = raw
    .split(/\n\s*\n/)
    .map(b => b.replace(/\s+/g, ' ').trim())
    .filter(b => b.length > 45);

  const PER_PAGE = 6;
  const passages: IngestedPassages = blocks.map((text, i) => ({
    page: Math.floor(i / PER_PAGE) + 1,
    para: (i % PER_PAGE) + 1,
    text
  }));

  return passages;
}

/**
 * Generic ingestion dispatcher based on file extension.
 */
export async function ingestFile(
  file: File,
  onTrace?: (title: string, msg: string, thinking: boolean) => void
): Promise<IngestedPassages> {
  const isPdf = /\.pdf$/i.test(file.name);
  return isPdf ? await ingestPDF(file, onTrace) : await ingestText(file);
}
