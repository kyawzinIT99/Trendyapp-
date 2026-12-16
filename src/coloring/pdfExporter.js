// In-browser multi-page A4 / US Letter PDF builder using pdf-lib.
// Every page is rendered at 200 DPI pure B&W on-device — zero server upload.
import { PDFDocument } from 'pdf-lib';
import { PAPER_SIZES, buildBookPages } from './catalog.js';
import { renderColoringPage } from './pageRenderer.js';

export async function exportColoringPdf(model, { sampleOnly = false, onProgress, signal } = {}) {
  const started = performance.now();
  const paper = PAPER_SIZES[model.paperSize] || PAPER_SIZES.a4;
  const allPages = buildBookPages(model);
  const selected = sampleOnly ? allPages.slice(0, 2) : allPages;

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`${model.name} - Trendy Coloring Book`);
  pdfDoc.setAuthor('Trendy Coloring Studio');
  pdfDoc.setCreator('trendyshop.app/coloring/');

  const canvas = document.createElement('canvas');
  canvas.width = paper.pxW;
  canvas.height = paper.pxH;

  for (let i = 0; i < selected.length; i += 1) {
    if (signal?.aborted) throw new DOMException('PDF export cancelled', 'AbortError');
    renderColoringPage(canvas, selected[i], model);
    const pngBlob = await new Promise((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Failed to encode PDF page'))), 'image/png');
    });
    const pngBytes = await pngBlob.arrayBuffer();
    const img = await pdfDoc.embedPng(pngBytes);
    const pdfPage = pdfDoc.addPage([paper.ptW, paper.ptH]);
    pdfPage.drawImage(img, { x: 0, y: 0, width: paper.ptW, height: paper.ptH });
    onProgress?.((i + 1) / selected.length);
    // Yield to browser paint loop between pages on slower phones
    await new Promise((r) => setTimeout(r, 0));
  }

  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  return {
    blob,
    bytes: blob.size,
    ms: performance.now() - started,
    pageCount: selected.length,
  };
}
