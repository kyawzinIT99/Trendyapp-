// In-browser multi-page A4 / A5 / US Letter PDF builder using pdf-lib.
// Supports Standard (200 DPI JPEG 0.96) and Pro Print (300 DPI lossless PNG) for sharp black outlines.
import { PDFDocument } from 'pdf-lib';
import { PAPER_SIZES, buildBookPages } from './catalog.js';
import { loadArtImage, loadCoverImage, loadPrintLines, renderColoringPage } from './pageRenderer.js';
import { paintedImage } from './paint.js';

export async function exportColoringPdf(
  model,
  { sampleOnly = false, singleSided = false, onProgress, signal, paintings = {}, birthdayCard } = {},
) {
  const started = performance.now();
  const paper = PAPER_SIZES[model.paperSize] || PAPER_SIZES.a4;
  const isProPrint = model.quality === 'print' && !sampleOnly;
  const dpiScale = isProPrint ? 1.5 : 1; // 200 DPI -> 300 DPI
  const allPages = buildBookPages(model);
  const selected = sampleOnly ? allPages.slice(0, 2) : allPages;

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`${model.name} - Trendy Coloring Book`);
  pdfDoc.setAuthor(model.hideBrand && model.subtitle ? model.subtitle : 'Trendy Coloring Studio');
  pdfDoc.setCreator(model.hideBrand ? 'Trendy Print Edition' : 'trendyshop.app/coloring/');
  pdfDoc.setSubject(`Print-ready ${paper.label} (${isProPrint ? '300 DPI PNG' : '200 DPI'})`);
  if (birthdayCard) {
    const image = await pdfDoc.embedPng(await birthdayCard.arrayBuffer());
    const page = pdfDoc.addPage([paper.ptW, paper.ptH]);
    const { width, height } = image.scaleToFit(paper.ptW - 48, paper.ptH - 48);
    page.drawImage(image, { x: (paper.ptW - width) / 2, y: (paper.ptH - height) / 2, width, height });
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(paper.pxW * dpiScale);
  canvas.height = Math.round(paper.pxH * dpiScale);
  const fullColorCover = model.colorCover !== false ? await loadCoverImage(model.themeId) : null;

  for (let i = 0; i < selected.length; i += 1) {
    if (signal?.aborted) throw new DOMException('PDF export cancelled', 'AbortError');
    const page = selected[i];
    for (const upcoming of selected.slice(i + 1, i + 4)) loadArtImage(upcoming.artId);
    const [source, lines] = await Promise.all([loadArtImage(page.artId), loadPrintLines(page.artId)]);
    if (signal?.aborted) throw new DOMException('PDF export cancelled', 'AbortError');
    if (page.artId && !source) throw new Error('Picture unavailable. Please retry.');
    const picture = paintedImage(source, paintings[page.artId], lines || source);
    const artMap = new Map([[page.artId, picture]]);
    if (fullColorCover) artMap.set(`cover:${model.themeId}`, fullColorCover);
    renderColoringPage(canvas, page, model, artMap);

    const mime = isProPrint ? 'image/png' : 'image/jpeg';
    const pageBlob = await new Promise((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Failed to encode PDF page'))), mime, isProPrint ? undefined : 0.96);
    });
    const img = isProPrint
      ? await pdfDoc.embedPng(await pageBlob.arrayBuffer())
      : await pdfDoc.embedJpg(await pageBlob.arrayBuffer());
    const pdfPage = pdfDoc.addPage([paper.ptW, paper.ptH]);
    pdfPage.drawImage(img, { x: 0, y: 0, width: paper.ptW, height: paper.ptH });
    // Coco Wyo / Bold & Easy standard: add blank reverse page after coloring plates for alcohol markers.
    if (singleSided && page.kind === 'page') {
      pdfDoc.addPage([paper.ptW, paper.ptH]);
    }
    onProgress?.((i + 1) / selected.length);
    await new Promise((r) => setTimeout(r, 0));
  }

  if (signal?.aborted) throw new DOMException('PDF export cancelled', 'AbortError');
  const pdfBytes = await pdfDoc.save();
  const blob = new Blob([pdfBytes], { type: 'application/pdf' });
  return {
    blob,
    bytes: blob.size,
    ms: performance.now() - started,
    pageCount: pdfDoc.getPageCount(),
    dpi: isProPrint ? 300 : 200,
  };
}
