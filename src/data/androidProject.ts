export type ProjectCategory =
  | 'Gradle & Signing'
  | 'Manifest & Security'
  | 'Kotlin Source'
  | 'Layouts & Menus'
  | 'Resources & Icons';

export interface ProjectFile {
  path: string;
  zipPath: string;
  name: string;
  category: ProjectCategory;
  language: 'kotlin' | 'xml' | 'gradle' | 'properties' | 'markdown' | 'text';
  content: string;
}

const rawFiles = import.meta.glob('/EzPDFReader/**/*', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const rawGitignore = import.meta.glob('/EzPDFReader/.gitignore', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const rawRootWorkflows = import.meta.glob('/.github/workflows/*.yml', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

function classifyFile(relativePath: string): {
  category: ProjectCategory;
  language: ProjectFile['language'];
} {
  if (relativePath.endsWith('.kt')) {
    return { category: 'Kotlin Source', language: 'kotlin' };
  }
  if (
    relativePath.endsWith('AndroidManifest.xml') ||
    relativePath.endsWith('proguard-rules.pro') ||
    relativePath.endsWith('file_paths.xml')
  ) {
    return {
      category: 'Manifest & Security',
      language: relativePath.endsWith('.xml') ? 'xml' : 'text',
    };
  }
  if (
    relativePath.includes('/res/layout/') ||
    relativePath.includes('/res/menu/')
  ) {
    return { category: 'Layouts & Menus', language: 'xml' };
  }
  if (relativePath.includes('/res/')) {
    return { category: 'Resources & Icons', language: 'xml' };
  }
  if (relativePath.endsWith('.gradle.kts')) {
    return { category: 'Gradle & Signing', language: 'gradle' };
  }
  if (relativePath.endsWith('.md')) {
    return { category: 'Gradle & Signing', language: 'markdown' };
  }
  return {
    category: 'Gradle & Signing',
    language: relativePath.endsWith('.properties') || relativePath.endsWith('.example')
      ? 'properties'
      : 'text',
  };
}

const CATEGORY_ORDER: Record<ProjectCategory, number> = {
  'Manifest & Security': 0,
  'Kotlin Source': 1,
  'Gradle & Signing': 2,
  'Layouts & Menus': 3,
  'Resources & Icons': 4,
};

export function getAndroidProjectFiles(): ProjectFile[] {
  const ezFiles: ProjectFile[] = Object.entries({ ...rawFiles, ...rawGitignore }).map(
    ([fullPath, content]) => {
      const relativePath = fullPath.replace(/^\/EzPDFReader\//, '');
      const name = relativePath.split('/').pop() || relativePath;
      const { category, language } = classifyFile(relativePath);
      return {
        path: relativePath,
        zipPath: `EzPDFReader/${relativePath}`,
        name,
        category,
        language,
        content,
      };
    }
  );

  const workflowFiles: ProjectFile[] = Object.entries(rawRootWorkflows).map(
    ([fullPath, content]) => {
      const relativePath = fullPath.replace(/^\//, '');
      const name = relativePath.split('/').pop() || relativePath;
      return {
        path: relativePath,
        zipPath: relativePath,
        name,
        category: 'Gradle & Signing',
        language: 'text',
        content,
      };
    }
  );

  return [...ezFiles, ...workflowFiles].sort((a, b) => {
    const catDiff = CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category];
    if (catDiff !== 0) return catDiff;
    return a.zipPath.localeCompare(b.zipPath);
  });
}
