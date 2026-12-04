import React, { useMemo, useState } from 'react';
import { Check, Copy, FileCode, Search } from 'lucide-react';
import { ProjectCategory, ProjectFile } from '../data/androidProject';

interface SourceExplorerProps {
  files: ProjectFile[];
}

const CATEGORIES: Array<'All' | ProjectCategory> = [
  'All',
  'Manifest & Security',
  'Kotlin Source',
  'Gradle & Signing',
  'Layouts & Menus',
  'Resources & Icons',
];

export const SourceExplorer: React.FC<SourceExplorerProps> = ({ files }) => {
  const [selectedPath, setSelectedPath] = useState<string>(
    files.find((f) => f.name === 'MainActivity.kt')?.path || files[0]?.path || ''
  );
  const [category, setCategory] = useState<'All' | ProjectCategory>('All');
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);

  const filteredFiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return files.filter((f) => {
      if (category !== 'All' && f.category !== category) return false;
      if (q && !f.path.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [files, category, query]);

  const activeFile = useMemo(
    () => files.find((f) => f.path === selectedPath) || filteredFiles[0] || files[0],
    [files, filteredFiles, selectedPath]
  );

  const lines = useMemo(() => (activeFile ? activeFile.content.split('\n') : []), [activeFile]);

  const handleCopy = async () => {
    if (!activeFile) return;
    await navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-4">
      {/* Category segmented filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                category === cat
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <span className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
          {filteredFiles.length} of {files.length} project files
        </span>
      </div>

      {/* IDE split pane */}
      <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:grid-cols-12">
        {/* Sidebar tree */}
        <aside className="border-b border-slate-200 dark:border-slate-800 lg:col-span-4 lg:border-b-0 lg:border-r">
          <div className="border-b border-slate-200 p-3 dark:border-slate-800">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter by filename or path..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 outline-none focus:border-red-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="max-h-[540px] divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800/70">
            {filteredFiles.length === 0 ? (
              <p className="p-4 text-xs text-slate-500 dark:text-slate-400">
                No files match &ldquo;{query}&rdquo;.
              </p>
            ) : (
              filteredFiles.map((file) => {
                const isSelected = activeFile?.path === file.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setSelectedPath(file.path)}
                    className={`flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left transition-colors ${
                      isSelected
                        ? 'bg-red-50/70 text-red-800 dark:bg-red-950/30 dark:text-red-300'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <FileCode className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-70" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-medium">{file.name}</div>
                      <div className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {file.path}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Code viewer */}
        <section className="flex flex-col lg:col-span-8">
          {activeFile && (
            <>
              <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
                <div className="min-w-0">
                  <div className="truncate font-mono text-xs font-medium text-slate-900 dark:text-slate-100">
                    EzPDFReader/{activeFile.path}
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{activeFile.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{lines.length} lines</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy File
                    </>
                  )}
                </button>
              </div>

              <div className="max-h-[540px] flex-1 overflow-auto bg-slate-950 p-4 text-slate-100">
                <table className="w-full border-collapse font-mono text-xs leading-relaxed">
                  <tbody>
                    {lines.map((line, i) => (
                      <tr key={i} className="hover:bg-slate-900/70">
                        <td className="w-10 select-none pr-4 text-right text-slate-500 tabular-nums align-top">
                          {i + 1}
                        </td>
                        <td className="whitespace-pre text-slate-100">{line || ' '}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
};
