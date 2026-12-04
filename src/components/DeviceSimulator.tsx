import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FileText,
  FolderOpen,
  MoreVertical,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
  MoveHorizontal,
  Maximize2,
  ArrowLeft,
  Share2,
  Info,
  ShieldCheck,
  Smartphone,
  Sun,
  Moon,
  RotateCw,
  AlertCircle,
} from 'lucide-react';
import { PdfCanvasPages } from './PdfCanvasPages';

type ScreenState = 'home' | 'viewer' | 'about' | 'privacy' | 'license';
type FitMode = 'width' | 'page';
type DocKind = 'sample' | 'local' | 'password' | 'corrupted' | 'empty';

interface RecentItem {
  id: string;
  name: string;
  kind: DocKind;
  fileBytes?: Uint8Array;
}

const INITIAL_RECENT: RecentItem[] = [
  { id: '1', name: 'EzPDF_User_Guide.pdf', kind: 'sample' },
  { id: '2', name: 'Q4_Financial_Summary.pdf', kind: 'sample' },
  { id: '3', name: 'Protected_Contract.pdf', kind: 'password' },
];

const SAMPLE_PAGES = [
  {
    title: 'EzPDF Reader — Architecture Overview',
    subtitle: 'Offline Document Rendering via Android PdfRenderer',
    paragraphs: [
      'EzPDF Reader opens PDF documents directly through the Android Storage Access Framework (ACTION_OPEN_DOCUMENT). No broad storage, media, contacts, SMS, location, or network permissions are ever declared.',
      'Pages are rendered lazily on a single-threaded background executor using android.graphics.pdf.PdfRenderer and cached in a bounded LruCache sized proportionally to available VM heap memory.',
    ],
  },
  {
    title: 'Memory & Bitmap Lifecycle',
    subtitle: 'Low-Footprint Page Recycling',
    paragraphs: [
      'Each visible page is drawn onto an ARGB_8888 bitmap with a clean white backdrop, capped at 2048px maximum dimension for sharp text without excessive memory allocation.',
      'When pages scroll out of the RecyclerView viewport or the document is closed, ViewHolders release references and unused bitmaps are recycled cleanly. File descriptors close deterministically in onDestroy().',
    ],
  },
  {
    title: 'Touch Gestures & Viewport Controls',
    subtitle: 'Pinch, Double-Tap, Pan & Fit Modes',
    paragraphs: [
      'ZoomablePdfContainer combines ScaleGestureDetector and GestureDetector to handle pinch-to-zoom (1.0x to 4.0x) and double-tap zoom around the focal coordinates.',
      'When zoomed past 1.0x, horizontal and vertical panning stay bounded to the page edges, while excess vertical drag delegates seamlessly to RecyclerView so readers can continue scrolling through pages.',
    ],
  },
  {
    title: 'Security & Play Protect Compliance',
    subtitle: 'Zero Permissions, Offline Only',
    paragraphs: [
      'AndroidManifest.xml sets android:allowBackup="false" and android:usesCleartextTraffic="false". Only MainActivity is exported="true" to support launcher entry and PDF "Open with" intents.',
      'Document sharing copies the active PDF into an isolated cache/shared directory and exposes a temporary read-only URI through androidx.core.content.FileProvider.',
    ],
  },
];

export const DeviceSimulator: React.FC = () => {
  const [darkDevice, setDarkDevice] = useState(false);
  const [landscape, setLandscape] = useState(false);
  const [screen, setScreen] = useState<ScreenState>('home');
  const [recentFiles, setRecentFiles] = useState<RecentItem[]>(INITIAL_RECENT);

  const [activeDoc, setActiveDoc] = useState<RecentItem>(INITIAL_RECENT[0]);
  const [currentPage, setCurrentPage] = useState(1);
  const [localTotalPages, setLocalTotalPages] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [fitMode, setFitMode] = useState<FitMode>('width');
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  const [homeMenuOpen, setHomeMenuOpen] = useState(false);
  const [viewerMenuOpen, setViewerMenuOpen] = useState(false);
  const [shareSheetOpen, setShareSheetOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const viewerScrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 2400);
    return () => clearTimeout(t);
  }, [toastMsg]);

  const openDocument = (item: RecentItem) => {
    setActiveDoc(item);
    setRecentFiles((prev) => [item, ...prev.filter((r) => r.name !== item.name)].slice(0, 10));
    setCurrentPage(1);
    setLocalTotalPages(item.kind === 'sample' ? SAMPLE_PAGES.length : 1);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setFitMode('width');
    setViewerMenuOpen(false);
    setHomeMenuOpen(false);
    setScreen('viewer');
    if (viewerScrollRef.current) {
      viewerScrollRef.current.scrollTop = 0;
    }
  };

  const handleLocalFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const buffer = await file.arrayBuffer();
    openDocument({
      id: String(Date.now()),
      name: file.name,
      kind: 'local',
      fileBytes: new Uint8Array(buffer),
    });
  };

  const handlePdfLoaded = useCallback((pageCount: number) => {
    setLocalTotalPages(pageCount);
    setCurrentPage(1);
  }, []);

  const handleCloseFromError = useCallback(() => {
    setScreen('home');
  }, []);

  const handleViewerScroll = () => {
    const el = viewerScrollRef.current;
    if (!el) return;
    const total = activeDoc.kind === 'sample' ? SAMPLE_PAGES.length : localTotalPages;
    if (total <= 0) return;
    const pageHeight = el.scrollHeight / total;
    if (pageHeight <= 0) return;
    const idx = Math.min(
      total,
      Math.max(1, Math.floor((el.scrollTop + el.clientHeight * 0.4) / pageHeight) + 1)
    );
    setCurrentPage(idx);
  };

  const handleZoomIn = () => setZoom((z) => Math.min(3, Number((z + 0.35).toFixed(2))));
  const handleZoomOut = () => {
    setZoom((z) => {
      const next = Math.max(1, Number((z - 0.35).toFixed(2)));
      if (next <= 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  const handleDoubleTap = () => {
    if (zoom > 1.1) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
    } else {
      setZoom(2);
    }
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (zoom <= 1) return;
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || zoom <= 1) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setPan({
      x: Math.max(-140 * (zoom - 1), Math.min(140 * (zoom - 1), dragStartRef.current.panX + dx)),
      y: Math.max(-120 * (zoom - 1), Math.min(120 * (zoom - 1), dragStartRef.current.panY + dy)),
    });
  };

  const handlePointerUp = () => setIsDragging(false);

  const surfaceBg = darkDevice ? 'bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-900';
  const cardBg = darkDevice
    ? 'bg-slate-800 border-slate-700 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';
  const mutedText = darkDevice ? 'text-slate-400' : 'text-slate-500';
  const dividerClass = darkDevice ? 'border-slate-800' : 'border-slate-200';
  const viewerBackdrop = darkDevice ? 'bg-slate-950' : 'bg-slate-200';

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
      {/* Left configuration & test cases column */}
      <div className="space-y-6 lg:col-span-5">
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Interactive Android Simulator
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Test the complete Material Design 3 user flow—file picker, recent history, vertical
            page scrolling, zoom and fit controls, error handling, Share sheet, and About/Legal
            screens.
          </p>

          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setDarkDevice((d) => !d)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              {darkDevice ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              {darkDevice ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
            </button>

            <button
              type="button"
              onClick={() => setLandscape((l) => !l)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              <RotateCw className="h-3.5 w-3.5" />
              {landscape ? 'Portrait View' : 'Landscape View'}
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Test Document Scenarios
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Open a real PDF from your computer or simulate how PdfViewerActivity handles edge cases.
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={handleLocalFileChange}
          />

          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-700 px-3.5 py-2.5 text-xs font-medium text-white transition-colors hover:bg-red-800 whitespace-nowrap"
            >
              <FolderOpen className="h-3.5 w-3.5" />
              Load Real PDF File
            </button>

            <button
              type="button"
              onClick={() =>
                openDocument({ id: 'sample', name: 'EzPDF_User_Guide.pdf', kind: 'sample' })
              }
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <FileText className="h-3.5 w-3.5" />
              4-Page Sample PDF
            </button>

            <button
              type="button"
              onClick={() =>
                openDocument({
                  id: 'pw',
                  name: 'Protected_Contract.pdf',
                  kind: 'password',
                })
              }
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <AlertCircle className="h-3.5 w-3.5 text-amber-600" />
              Password-Protected
            </button>

            <button
              type="button"
              onClick={() =>
                openDocument({
                  id: 'corrupt',
                  name: 'Corrupted_Scan.pdf',
                  kind: 'corrupted',
                })
              }
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <AlertCircle className="h-3.5 w-3.5 text-red-600" />
              Corrupted PDF
            </button>

            <button
              type="button"
              onClick={() =>
                openDocument({
                  id: 'empty',
                  name: 'Empty_Draft.pdf',
                  kind: 'empty',
                })
              }
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap sm:col-span-2"
            >
              <AlertCircle className="h-3.5 w-3.5 text-slate-500" />
              Empty (0-Page) PDF
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Zero-Permission Architecture
          </h3>
          <dl className="mt-3 divide-y divide-slate-100 text-xs dark:divide-slate-800">
            <div className="flex justify-between py-2">
              <dt className="text-slate-500 dark:text-slate-400">Package ID</dt>
              <dd className="font-mono text-slate-900 dark:text-slate-200">
                com.ezwebsol.pdfreader
              </dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-slate-500 dark:text-slate-400">SDK Range</dt>
              <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-200">
                minSdk 24 / targetSdk 35
              </dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-slate-500 dark:text-slate-400">Permissions Declared</dt>
              <dd className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                0 (SAF Only)
              </dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-slate-500 dark:text-slate-400">Renderer Engine</dt>
              <dd className="font-mono text-slate-900 dark:text-slate-200">
                android.graphics.pdf.PdfRenderer
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Right simulated Android device */}
      <div className="flex justify-center lg:col-span-7">
        <div
          className={`relative flex flex-col overflow-hidden rounded-[2rem] border-[6px] border-slate-800 shadow-lg transition-all duration-200 dark:border-slate-700 ${
            landscape ? 'h-[410px] w-full max-w-[680px]' : 'h-[690px] w-[356px]'
          } ${surfaceBg}`}
        >
          {/* Simulated Android status bar */}
          <div
            className={`flex h-6 shrink-0 items-center justify-between px-5 text-[11px] font-medium tabular-nums ${
              darkDevice ? 'bg-slate-900 text-slate-300' : 'bg-slate-50 text-slate-600'
            }`}
          >
            <span>9:41</span>
            <span className="flex items-center gap-1.5">
              <Smartphone className="h-3 w-3" />
              <span>Offline</span>
            </span>
          </div>

          {/* HOME SCREEN */}
          {screen === 'home' && (
            <div className="relative flex flex-1 flex-col overflow-hidden">
              <div className={`flex h-13 shrink-0 items-center justify-between border-b px-4 ${dividerClass}`}>
                <span className="text-base font-semibold">EzPDF Reader</span>
                <div className="relative">
                  <button
                    type="button"
                    aria-label="Home menu"
                    onClick={() => setHomeMenuOpen((o) => !o)}
                    className="rounded-full p-1.5 hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    <MoreVertical className="h-5 w-5" />
                  </button>
                  {homeMenuOpen && (
                    <div
                      className={`absolute right-0 top-10 z-20 w-44 rounded-xl border py-1.5 shadow-md ${cardBg}`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setHomeMenuOpen(false);
                          setScreen('about');
                        }}
                        className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm hover:bg-black/5 dark:hover:bg-white/5"
                      >
                        <Info className="h-4 w-4" />
                        About
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setHomeMenuOpen(false);
                          setScreen('privacy');
                        }}
                        className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm hover:bg-black/5 dark:hover:bg-white/5"
                      >
                        <ShieldCheck className="h-4 w-4" />
                        Privacy Policy
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4">
                <div className={`rounded-2xl border p-5 text-center ${cardBg}`}>
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-red-600/10 text-red-600 dark:text-red-400">
                    <FileText className="h-7 w-7" />
                  </div>
                  <h3 className="mt-3 text-base font-semibold">Fast, Private PDF Reading</h3>
                  <p className={`mt-1 text-xs leading-relaxed ${mutedText}`}>
                    Opens files directly from device storage without permissions or network access.
                  </p>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-red-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-red-800"
                  >
                    <FolderOpen className="h-4 w-4" />
                    Open PDF
                  </button>
                </div>

                <div className="mt-5 flex items-center justify-between">
                  <span className="text-xs font-semibold tracking-wide">Recently Opened</span>
                  {recentFiles.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setRecentFiles([]);
                        setToastMsg('Recent list cleared.');
                      }}
                      className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:underline dark:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Clear
                    </button>
                  )}
                </div>

                {recentFiles.length === 0 ? (
                  <p className={`mt-3 text-xs ${mutedText}`}>
                    No recently opened PDF files yet.
                  </p>
                ) : (
                  <div className="mt-2.5 space-y-2">
                    {recentFiles.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => openDocument(item)}
                        className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors hover:border-red-500/40 ${cardBg}`}
                      >
                        <FileText className="h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
                        <span className="truncate text-sm font-medium">{item.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PDF VIEWER SCREEN */}
          {screen === 'viewer' && (
            <div className="relative flex flex-1 flex-col overflow-hidden">
              {/* Top Viewer Toolbar */}
              <div className={`flex h-13 shrink-0 items-center gap-2 border-b px-2 ${dividerClass}`}>
                <button
                  type="button"
                  aria-label="Close document"
                  onClick={() => setScreen('home')}
                  className="rounded-full p-2 hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <X className="h-5 w-5" />
                </button>
                <span className="flex-1 truncate text-sm font-semibold">{activeDoc.name}</span>
                <div className="relative">
                  <button
                    type="button"
                    aria-label="Viewer menu"
                    onClick={() => setViewerMenuOpen((o) => !o)}
                    className="rounded-full p-2 hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    <MoreVertical className="h-5 w-5" />
                  </button>
                  {viewerMenuOpen && (
                    <div
                      className={`absolute right-0 top-10 z-20 w-40 rounded-xl border py-1.5 shadow-md ${cardBg}`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setViewerMenuOpen(false);
                          setShareSheetOpen(true);
                        }}
                        className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm hover:bg-black/5 dark:hover:bg-white/5"
                      >
                        <Share2 className="h-4 w-4" />
                        Share
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setViewerMenuOpen(false);
                          setScreen('about');
                        }}
                        className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm hover:bg-black/5 dark:hover:bg-white/5"
                      >
                        <Info className="h-4 w-4" />
                        About
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setViewerMenuOpen(false);
                          setScreen('home');
                        }}
                        className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm hover:bg-black/5 dark:hover:bg-white/5"
                      >
                        <X className="h-4 w-4" />
                        Close
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Viewer Canvas */}
              <div
                ref={viewerScrollRef}
                onScroll={handleViewerScroll}
                onDoubleClick={handleDoubleTap}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerLeave={handlePointerUp}
                className={`relative flex-1 overflow-y-auto overflow-x-hidden p-3 select-none ${viewerBackdrop} ${
                  zoom > 1 ? 'cursor-grab active:cursor-grabbing' : ''
                }`}
              >
                {activeDoc.kind === 'password' && (
                  <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                    <FileText className={`h-10 w-10 ${mutedText}`} />
                    <p className="mt-3 text-sm font-medium">
                      This PDF is password-protected and cannot be opened.
                    </p>
                    <button
                      type="button"
                      onClick={() => setScreen('home')}
                      className="mt-4 rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white"
                    >
                      Close
                    </button>
                  </div>
                )}

                {activeDoc.kind === 'corrupted' && (
                  <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                    <FileText className={`h-10 w-10 ${mutedText}`} />
                    <p className="mt-3 text-sm font-medium">
                      Unable to open this file. It may be corrupted or not a valid PDF.
                    </p>
                    <button
                      type="button"
                      onClick={() => setScreen('home')}
                      className="mt-4 rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white"
                    >
                      Close
                    </button>
                  </div>
                )}

                {activeDoc.kind === 'empty' && (
                  <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                    <FileText className={`h-10 w-10 ${mutedText}`} />
                    <p className="mt-3 text-sm font-medium">
                      This PDF document is empty and contains no pages.
                    </p>
                    <button
                      type="button"
                      onClick={() => setScreen('home')}
                      className="mt-4 rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white"
                    >
                      Close
                    </button>
                  </div>
                )}

                {activeDoc.kind === 'local' && activeDoc.fileBytes && (
                  <div
                    style={{
                      transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                      transformOrigin: 'top center',
                    }}
                    className="transition-transform duration-100"
                  >
                    <PdfCanvasPages
                      fileBytes={activeDoc.fileBytes}
                      fitMode={fitMode}
                      onLoaded={handlePdfLoaded}
                      onCloseError={handleCloseFromError}
                    />
                  </div>
                )}

                {activeDoc.kind === 'sample' && (
                  <div
                    style={{
                      transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                      transformOrigin: 'top center',
                    }}
                    className="space-y-3 transition-transform duration-100"
                  >
                    {SAMPLE_PAGES.map((pg, idx) => (
                      <div
                        key={pg.title}
                        className={`mx-auto rounded-sm bg-white p-5 text-slate-900 shadow-sm ${
                          fitMode === 'page' ? 'w-[78%]' : 'w-full'
                        }`}
                      >
                        <div className="flex items-center justify-between border-b border-slate-200 pb-2 text-[10px] text-slate-400">
                          <span>EzPDF Reader</span>
                          <span className="tabular-nums">Page {idx + 1}</span>
                        </div>
                        <h4 className="mt-3 text-sm font-bold text-slate-900">{pg.title}</h4>
                        <p className="mt-0.5 text-[11px] font-medium text-red-700">{pg.subtitle}</p>
                        <div className="mt-3 space-y-2.5 text-[11px] leading-relaxed text-slate-700">
                          {pg.paragraphs.map((p, pIdx) => (
                            <p key={pIdx}>{p}</p>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Bottom Reader Controls */}
              {(activeDoc.kind === 'sample' || activeDoc.kind === 'local') && (
                <div className={`flex h-12 shrink-0 items-center justify-between border-t px-2 ${dividerClass}`}>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      title="Zoom Out"
                      onClick={handleZoomOut}
                      className="rounded-lg p-2 hover:bg-black/5 dark:hover:bg-white/10"
                    >
                      <ZoomOut className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      title="Zoom In"
                      onClick={handleZoomIn}
                      className="rounded-lg p-2 hover:bg-black/5 dark:hover:bg-white/10"
                    >
                      <ZoomIn className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      title="Fit to Width"
                      onClick={() => {
                        setFitMode('width');
                        setZoom(1);
                        setPan({ x: 0, y: 0 });
                      }}
                      className={`rounded-lg p-2 ${
                        fitMode === 'width'
                          ? 'text-red-600 dark:text-red-400'
                          : 'hover:bg-black/5 dark:hover:bg-white/10'
                      }`}
                    >
                      <MoveHorizontal className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      title="Fit to Page"
                      onClick={() => {
                        setFitMode('page');
                        setZoom(1);
                        setPan({ x: 0, y: 0 });
                      }}
                      className={`rounded-lg p-2 ${
                        fitMode === 'page'
                          ? 'text-red-600 dark:text-red-400'
                          : 'hover:bg-black/5 dark:hover:bg-white/10'
                      }`}
                    >
                      <Maximize2 className="h-4 w-4" />
                    </button>
                  </div>

                  <span className="px-2 text-xs font-medium tabular-nums">
                    {activeDoc.kind === 'sample'
                      ? `${currentPage} / ${SAMPLE_PAGES.length}`
                      : `${currentPage} / ${localTotalPages}`}
                  </span>
                </div>
              )}

              {/* Android Share Sheet Overlay */}
              {shareSheetOpen && (
                <div className="absolute inset-0 z-30 flex items-end bg-black/50">
                  <div className={`w-full rounded-t-2xl p-4 ${surfaceBg}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold">Share PDF</span>
                      <button
                        type="button"
                        onClick={() => setShareSheetOpen(false)}
                        className="text-xs font-medium text-red-600 dark:text-red-400"
                      >
                        Cancel
                      </button>
                    </div>
                    <p className={`mt-1 truncate font-mono text-[11px] ${mutedText}`}>
                      content://com.ezwebsol.pdfreader.fileprovider/shared_pdfs/{activeDoc.name}
                    </p>
                    <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs">
                      {['Mail', 'Messages', 'Save to Drive'].map((target) => (
                        <button
                          key={target}
                          type="button"
                          onClick={() => {
                            setShareSheetOpen(false);
                            setToastMsg(`Shared via ${target} (READ_URI_PERMISSION)`);
                          }}
                          className={`rounded-xl border p-3 font-medium ${cardBg}`}
                        >
                          {target}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ABOUT SCREEN */}
          {screen === 'about' && (
            <div className="flex flex-1 flex-col overflow-hidden">
              <div className={`flex h-13 shrink-0 items-center gap-3 border-b px-3 ${dividerClass}`}>
                <button
                  type="button"
                  onClick={() => setScreen('home')}
                  className="rounded-full p-1.5 hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <span className="text-base font-semibold">About</span>
              </div>

              <div className="flex-1 overflow-y-auto p-4">
                <div className="flex items-center gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
                    <FileText className="h-6 w-6 text-red-500" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold">EzPDF Reader</h3>
                    <p className={`text-xs ${mutedText}`}>Version 1.0.0</p>
                  </div>
                </div>

                <div className={`mt-4 rounded-xl border p-3.5 text-xs leading-relaxed ${cardBg}`}>
                  Created by EzWebSol.com, personal use only. Copyright to EzWebSol.com. Email:
                  info@ezwebsol.com
                  <br />
                  Contact: +92-333-865-7775.
                  <br />
                  This application never uses private records like Contacts, SMS, location etc.
                </div>

                <h4 className="mt-5 text-xs font-semibold">Legal & Privacy</h4>
                <div className="mt-2 space-y-2">
                  <button
                    type="button"
                    onClick={() => setScreen('privacy')}
                    className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-xs font-medium ${cardBg}`}
                  >
                    <span>Privacy Policy</span>
                    <span className={mutedText}>View</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setScreen('license')}
                    className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-xs font-medium ${cardBg}`}
                  >
                    <span>License</span>
                    <span className={mutedText}>View</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* PRIVACY POLICY SCREEN */}
          {screen === 'privacy' && (
            <div className="flex flex-1 flex-col overflow-hidden">
              <div className={`flex h-13 shrink-0 items-center gap-3 border-b px-3 ${dividerClass}`}>
                <button
                  type="button"
                  onClick={() => setScreen('about')}
                  className="rounded-full p-1.5 hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <span className="text-base font-semibold">Privacy Policy</span>
              </div>
              <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs leading-relaxed">
                <p className="font-semibold">EzPDF Reader works 100% offline on your device.</p>
                <p>
                  1. Zero Data Collection: This application does not collect, store, track, or
                  transmit any personal data, usage analytics, or crash telemetry.
                </p>
                <p>
                  2. No Sensitive Permissions: EzPDF Reader never requests or accesses your
                  Contacts, SMS, Call Logs, Camera, Microphone, or Location.
                </p>
                <p>
                  3. Local Document Access Only: PDF files are opened strictly on your device using
                  Android&apos;s system file picker (Storage Access Framework) and are never
                  uploaded to any server.
                </p>
                <p>
                  4. Recent Files List: Stores only file names and document URIs in app-private
                  storage and can be cleared anytime.
                </p>
              </div>
            </div>
          )}

          {/* LICENSE SCREEN */}
          {screen === 'license' && (
            <div className="flex flex-1 flex-col overflow-hidden">
              <div className={`flex h-13 shrink-0 items-center gap-3 border-b px-3 ${dividerClass}`}>
                <button
                  type="button"
                  onClick={() => setScreen('about')}
                  className="rounded-full p-1.5 hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <span className="text-base font-semibold">License</span>
              </div>
              <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs leading-relaxed">
                <p className="font-semibold">
                  All rights reserved, Copyright EzWebSol.com. Personal use only.
                </p>
                <p>
                  Security & Integrity Notice: This application contains no malware, spyware,
                  adware, third-party trackers, hidden background services, or harmful code. All
                  rendering is performed locally using Android&apos;s built-in PdfRenderer.
                </p>
              </div>
            </div>
          )}

          {/* Simulated Toast */}
          {toastMsg && (
            <div className="pointer-events-none absolute bottom-14 left-1/2 z-40 -translate-x-1/2 rounded-lg bg-slate-900 px-3.5 py-2 text-[11px] font-medium text-white shadow-md dark:bg-slate-100 dark:text-slate-900">
              {toastMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
