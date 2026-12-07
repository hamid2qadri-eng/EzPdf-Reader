import React, { useState } from 'react';
import { Check, Copy, ShieldCheck } from 'lucide-react';

const DATA_SAFETY_TEXT = 'No data collected, no data shared.';

export const PlayStoreGuide: React.FC = () => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyText = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const keystoreCmd = `keytool -genkeypair -v \\
  -keystore ezpdf-release.jks \\
  -keyalg RSA -keysize 2048 -validity 10000 \\
  -alias ezpdf_key`;

  const gradleBuildCmd = `./gradlew bundleRelease\n./gradlew assembleRelease`;

  return (
    <div className="space-y-8">
      {/* Top Play Console Data Safety Highlight */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              Google Play Console Data Safety Declaration
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Because EzPDF Reader declares zero permissions and has zero network or analytics SDKs,
              use this exact declaration in Play Console:
            </p>
          </div>
          <button
            type="button"
            onClick={() => copyText('safety', DATA_SAFETY_TEXT)}
            className="inline-flex items-center gap-2 rounded-lg bg-red-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-red-800 whitespace-nowrap shrink-0"
          >
            {copiedId === 'safety' ? (
              <>
                <Check className="h-3.5 w-3.5" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy Declaration
              </>
            )}
          </button>
        </div>

        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 font-mono text-sm font-medium text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100">
          {DATA_SAFETY_TEXT}
        </div>
      </div>

      {/* Step-by-step instructions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            01. Run &amp; Debug in Android Studio
          </h3>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            <li>
              Download and unzip the project using the <strong className="font-semibold text-slate-900 dark:text-slate-100">Download Project (.zip)</strong> button in the header.
            </li>
            <li>
              Open the extracted <code className="font-mono text-xs">EzPDFReader</code> folder in
              Android Studio (Ladybug or newer) with JDK 17.
            </li>
            <li>
              Wait for Gradle sync to finish (<code className="font-mono text-xs">minSdk 24</code>,{' '}
              <code className="font-mono text-xs">targetSdk 35</code>,{' '}
              <code className="font-mono text-xs">compileSdk 35</code>).
            </li>
            <li>
              Select an emulator or USB-connected Android device and click{' '}
              <strong className="font-semibold text-slate-900 dark:text-slate-100">Run</strong>.
            </li>
          </ol>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              02. Generate Release Keystore
            </h3>
            <button
              type="button"
              onClick={() => copyText('keystore', keystoreCmd)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {copiedId === 'keystore' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copiedId === 'keystore' ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Run inside <code className="font-mono text-xs">EzPDFReader/</code>, then copy{' '}
            <code className="font-mono text-xs">keystore.properties.example</code> to{' '}
            <code className="font-mono text-xs">keystore.properties</code> and enter your passwords.
          </p>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-950 p-3.5 font-mono text-xs leading-relaxed text-slate-100">
            {keystoreCmd}
          </pre>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              03. Build APK &amp; Signed AAB
            </h3>
            <button
              type="button"
              onClick={() => copyText('gradle', gradleBuildCmd)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {copiedId === 'gradle' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copiedId === 'gradle' ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            In Android Studio, use <strong className="font-semibold text-slate-900 dark:text-slate-100">Build &gt; Build Bundle(s) / APK(s) &gt; Build APK(s)</strong> (or <strong className="font-semibold text-slate-900 dark:text-slate-100">Generate Signed Bundle / APK</strong> for release). No local Android Studio? Push the repository to GitHub to run the root <code className="font-mono text-xs">.github/workflows/build-apk.yml</code> workflow (which builds inside <code className="font-mono text-xs">EzPDFReader/</code>) and download the compiled <code className="font-mono text-xs">.apk</code> artifacts.
          </p>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-950 p-3.5 font-mono text-xs leading-relaxed text-slate-100">
            {gradleBuildCmd}
          </pre>
          <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <div>
              Play Store AAB:{' '}
              <code className="font-mono text-slate-800 dark:text-slate-200">
                app/build/outputs/bundle/release/app-release.aab
              </code>
            </div>
            <div>
              Direct APK:{' '}
              <code className="font-mono text-slate-800 dark:text-slate-200">
                app/build/outputs/apk/release/app-release.apk
              </code>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              04. Play Protect &amp; Manifest Audit
            </h3>
          </div>
          <dl className="mt-3 divide-y divide-slate-100 text-xs dark:divide-slate-800">
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-slate-500 dark:text-slate-400">Declared Permissions</dt>
              <dd className="font-mono font-medium text-emerald-700 dark:text-emerald-400">
                None (SAF ACTION_OPEN_DOCUMENT)
              </dd>
            </div>
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-slate-500 dark:text-slate-400">allowBackup / cleartext</dt>
              <dd className="font-mono text-slate-900 dark:text-slate-200">false / false</dd>
            </div>
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-slate-500 dark:text-slate-400">exported=&quot;true&quot;</dt>
              <dd className="font-mono text-slate-900 dark:text-slate-200">MainActivity only</dd>
            </div>
            <div className="flex justify-between gap-4 py-2">
              <dt className="text-slate-500 dark:text-slate-400">Third-party SDKs / Ads</dt>
              <dd className="font-mono text-slate-900 dark:text-slate-200">0 (AndroidX + Material 3 only)</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
};
