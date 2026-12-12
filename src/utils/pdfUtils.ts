import { jsPDF } from 'jspdf';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { BoardPage, BoardProject } from '../types/board';
import { renderPageToCanvas } from '../components/SmartBoard/canvasRenderer';
import { generateId } from './storage';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

/**
 * Renders every page of an uploaded PDF file into high-res PNG data URLs
 * and returns SmartBoard BoardPage objects so teachers can annotate over slides!
 */
export async function importPdfAsPages(file: File): Promise<BoardPage[]> {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const pages: BoardPage[] = [];

  const maxPages = Math.min(pdf.numPages, 25); // Guard against huge PDFs
  for (let i = 1; i <= maxPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 1.6 });
    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext('2d')!;
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;

    const dataUrl = canvas.toDataURL('image/png');
    pages.push({
      id: generateId('page'),
      title: `${file.name} - Page ${i}`,
      theme: 'dark-slate',
      grid: 'none',
      backgroundImage: dataUrl,
      elements: [],
    });
  }

  return pages;
}

/**
 * Exports all pages of the current SmartBoard lecture to a multi-page landscape PDF.
 */
export async function exportBoardToPdf(
  board: BoardProject,
  imageCache: Map<string, HTMLImageElement>
): Promise<void> {
  // Ensure all images & background images are loaded
  const urlsToLoad: string[] = [];
  for (const page of board.pages) {
    if (page.backgroundImage && !imageCache.has(page.backgroundImage)) {
      urlsToLoad.push(page.backgroundImage);
    }
    for (const el of page.elements) {
      if (el.type === 'image' && !imageCache.has(el.src)) {
        urlsToLoad.push(el.src);
      }
    }
  }

  await Promise.all(
    urlsToLoad.map(
      (url) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            imageCache.set(url, img);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = url;
        })
    )
  );

  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'px',
    format: [1280, 720],
  });

  board.pages.forEach((page, idx) => {
    if (idx > 0) pdf.addPage([1280, 720], 'landscape');
    const canvas = renderPageToCanvas(page, 1280, 720, imageCache);
    const imgData = canvas.toDataURL('image/jpeg', 0.92);
    pdf.addImage(imgData, 'JPEG', 0, 0, 1280, 720);
  });

  const safeName = board.title.replace(/[^a-z0-9\u0980-\u09FF _-]/gi, '_').trim() || 'SmartBoard_Notes';
  pdf.save(`${safeName}.pdf`);
}
