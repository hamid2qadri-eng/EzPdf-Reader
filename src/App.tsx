import { useMemo, useState } from 'react';
import { Download, Moon, Sun } from 'lucide-react';
import { getAndroidProjectFiles } from './data/androidProject';
import { createZipBlob } from './utils/zipBuilder';
import { DeviceSimulator } from './components/DeviceSimulator';
import { SourceExplorer } from './components/SourceExplorer';
import { PlayStoreGuide } from './components/PlayStoreGuide';

type ActiveTab = 'preview' | 'source' | 'release';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('preview');
  const [darkUi, setDarkUi] = useState(false);

  const projectFiles = useMemo(() => getAndroidProjectFiles(), []);

  const toggleTheme = () => {
    const next = !darkUi;
    setDarkUi(next);
    document.documentElement.classList.toggle('dark', next);
  };

  const handleDownloadZip = () => {
    const entries = projectFiles.map((f) => ({
      path: `EzPDFReader/${f.path}`,
      content: f.content,
    }));
    const blob = createZipBlob(entries);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'EzPDFReader-AndroidStudio.zip';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Bar Contract: Brand wordmark — Nav tabs — 1 primary CTA */}
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('preview');
            }}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-slate-100"
          >
            EzPDF Reader
          </a>

          <nav className="flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('preview')}
              className={`border-b-2 pb-0.5 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'preview'
                  ? 'border-red-700 text-slate-900 dark:border-red-500 dark:text-slate-100'
                  : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Device Preview
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('source')}
              className={`border-b-2 pb-0.5 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'source'
                  ? 'border-red-700 text-slate-900 dark:border-red-500 dark:text-slate-100'
                  : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Source Code
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('release')}
              className={`border-b-2 pb-0.5 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'release'
                  ? 'border-red-700 text-slate-900 dark:border-red-500 dark:text-slate-100'
                  : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Build &amp; Play Store
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleDownloadZip}
              className="inline-flex items-center gap-2 rounded-lg bg-red-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-red-800 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Download Project (.zip)
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-6 py-8">
        <div className="mb-8 flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800 sm:flex-row sm:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>com.ezwebsol.pdfreader</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">minSdk 24 / targetSdk 35</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{projectFiles.length} project files</span>
            </div>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Kotlin Android Studio Project
            </h1>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 sm:self-auto"
          >
            {darkUi ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            {darkUi ? 'Light Workspace' : 'Dark Workspace'}
          </button>
        </div>

        {activeTab === 'preview' && <DeviceSimulator />}
        {activeTab === 'source' && <SourceExplorer files={projectFiles} />}
        {activeTab === 'release' && <PlayStoreGuide />}
      </main>

      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        EzPDF Reader · Created by EzWebSol.com · info@ezwebsol.com
      </footer>
    </div>
  );
}
