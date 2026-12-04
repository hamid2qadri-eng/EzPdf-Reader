import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { FileText, Loader2 } from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

interface PdfCanvasPagesProps {
  fileBytes: Uint8Array;
  fitMode: 'width' | 'page';
  onLoaded: (pageCount: number) => void;
  onCloseError: () => void;
}

interface RenderedPage {
  pageNumber: number;
  width: number;
  height: number;
  dataUrl: string;
}

export const PdfCanvasPages: React.FC<PdfCanvasPagesProps> = ({
  fileBytes,
  fitMode,
  onLoaded,
  onCloseError,
}) => {
  const [pages, setPages] = useState<RenderedPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    async function loadAndRender() {
      setLoading(true);
      setErrorMessage(null);
      setPages([]);

      try {
        // Clone buffer so PDF.js worker transfer never detaches stored bytes
        loadingTask = pdfjsLib.getDocument({ data: fileBytes.slice(0) });
        const pdf = await loadingTask.promise;
        if (cancelled) {
          await pdf.cleanup();
          return;
        }

        if (pdf.numPages <= 0) {
          await pdf.cleanup();
          setErrorMessage('This PDF document is empty and contains no pages.');
          setLoading(false);
          return;
        }

        onLoaded(pdf.numPages);

        const renderedList: RenderedPage[] = [];
        const renderWidth = 640;

        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          if (cancelled) break;
          const page = await pdf.getPage(pageNum);
          const unscaledViewport = page.getViewport({ scale: 1 });
          const scale = (renderWidth / unscaledViewport.width) * Math.min(window.devicePixelRatio || 1, 2);
          const viewport = page.getViewport({ scale });

          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.floor(viewport.width));
          canvas.height = Math.max(1, Math.floor(viewport.height));

          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            await page.render({ canvas, canvasContext: ctx, viewport }).promise;
            renderedList.push({
              pageNumber: pageNum,
              width: unscaledViewport.width,
              height: unscaledViewport.height,
              dataUrl: canvas.toDataURL('image/png'),
            });
            if (!cancelled) {
              setPages([...renderedList]);
            }
          }
          page.cleanup();
        }

        await pdf.cleanup();
        if (!cancelled) {
          setLoading(false);
        }
      } catch (err: unknown) {
        if (cancelled) return;
        const name =
          err && typeof err === 'object' && 'name' in err
            ? String((err as { name: unknown }).name)
            : '';
        if (name === 'PasswordException') {
          setErrorMessage('This PDF is password-protected and cannot be opened.');
        } else {
          setErrorMessage(
            'Unable to open this file. It may be corrupted or not a valid PDF.'
          );
        }
        setLoading(false);
      }
    }

    loadAndRender();

    return () => {
      cancelled = true;
      loadingTask?.destroy().catch(() => {});
    };
  }, [fileBytes, onLoaded]);

  if (errorMessage) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-6 text-center">
        <FileText className="h-10 w-10 text-slate-400" />
        <p className="mt-3 text-sm font-medium">{errorMessage}</p>
        <button
          type="button"
          onClick={onCloseError}
          className="mt-4 rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white"
        >
          Close
        </button>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="space-y-3">
      {pages.map((pg) => (
        <div
          key={pg.pageNumber}
          className={`mx-auto overflow-hidden rounded-sm bg-white shadow-sm ${
            fitMode === 'page' ? 'w-[78%]' : 'w-full'
          }`}
        >
          <img
            src={pg.dataUrl}
            alt={`PDF Page ${pg.pageNumber}`}
            draggable={false}
            className="block h-auto w-full select-none"
          />
        </div>
      ))}

      {loading && (
        <div className="flex items-center justify-center gap-2 py-6 text-xs text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{pages.length === 0 ? 'Rendering PDF...' : 'Rendering remaining pages...'}</span>
        </div>
      )}
    </div>
  );
};
