import { cp, mkdir, readdir, rm, stat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export const BROWSER_SRC_FILES = [
  'geometry.js',
  'chat-core.js',
  'plan-core.js',
  'templates.js',
  'space.js',
  'tools.js',
  'provider-url.js',
];

export const ASSETS_DIR = join(root, 'dist', 'assets');

async function assertFile(path) {
  const info = await stat(path);
  if (!info.isFile()) throw new Error(`${path} is not a file`);
}

export async function stageAssets(outDir = ASSETS_DIR) {
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  await cp(join(root, 'public'), outDir, { recursive: true });
  const srcDir = join(outDir, 'src');
  await mkdir(srcDir, { recursive: true });
  for (const name of BROWSER_SRC_FILES) {
    await assertFile(join(root, 'src', name));
    await cp(join(root, 'src', name), join(srcDir, name));
  }
  const files = await readdir(outDir, { recursive: true });
  return { outDir, files };
}

const invokedDirectly = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  const { outDir, files } = await stageAssets();
  console.log(`Staged ${files.length} files in ${outDir}`);
}
