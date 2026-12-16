// In-browser multi-page A4 / US Letter PDF builder using pdf-lib.
// Preloads crisp print-ready line art and renders at 200 DPI directly on-device.
import { PDFDocument } from 'pdf-lib';
import { PAPER_SIZES, buildBookPages } from './catalog.js';
import { loadArtImage, renderColoringPage } from './pageRenderer.js';
import { paintedImage } from './paint.js';

export async function exportColoringPdf(model, { sampleOnly = false, onProgress, signal, paintings = {}, birthdayCard } = {}) {
  const started = performance.now();
  const paper = PAPER_SIZES[model.paperSize] || PAPER_SIZES.a4;
  const allPages = buildBookPages(model);
  const selected = sampleOnly ? allPages.slice(0, 2) : allPages;

  // Preload all unique line-art images required by this book
  const artIds = [...new Set(selected.map((p) => p.artId).filter(Boolean))];
  const loaded = await Promise.all(artIds.map(async (id) => [id, await loadArtImage(id)]));
  const artMap = new Map(loaded);

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`${model.name} - Trendy Coloring Book`);
  pdfDoc.setAuthor('Trendy Coloring Studio');
  pdfDoc.setCreator('trendyshop.app/coloring/');
  if (birthdayCard) {
    const image = await pdfDoc.embedPng(await birthdayCard.arrayBuffer());
    const page = pdfDoc.addPage([paper.ptW, paper.ptH]);
    const { width, height } = image.scaleToFit(paper.ptW - 48, paper.ptH - 48);
    page.drawImage(image, { x: (paper.ptW - width) / 2, y: (paper.ptH - height) / 2, width, height });
  }

  const canvas = document.createElement('canvas');
  canvas.width = paper.pxW;
  canvas.height = paper.pxH;

  for (let i = 0; i < selected.length; i += 1) {
    if (signal?.aborted) throw new DOMException('PDF export cancelled', 'AbortError');
    const page = selected[i];
    const source = artMap.get(page.artId);
    if (page.artId && !source) throw new Error('Picture unavailable. Please retry.');
    const picture = paintedImage(source, paintings[page.artId]);
    renderColoringPage(canvas, page, model, new Map([[page.artId, picture]]));
    const pngBlob = await new Promise((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Failed to encode PDF page'))), 'image/png');
    });
    const pngBytes = await pngBlob.arrayBuffer();
    const img = await pdfDoc.embedPng(pngBytes);
    const pdfPage = pdfDoc.addPage([paper.ptW, paper.ptH]);
    pdfPage.drawImage(img, { x: 0, y: 0, width: paper.ptW, height: paper.ptH });
    onProgress?.((i + 1) / selected.length);
    await new Promise((r) => setTimeout(r, 0));
  }

  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  return {
    blob,
    bytes: blob.size,
    ms: performance.now() - started,
    pageCount: pdfDoc.getPageCount(),
  };
}
