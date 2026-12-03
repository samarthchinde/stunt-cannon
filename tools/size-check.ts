import fs from 'node:fs';
import path from 'node:path';

const MAX_FIRST_DOWNLOAD_BYTES = 5 * 1024 * 1024;
const MAX_TOTAL_BYTES = 8 * 1024 * 1024;
const MAX_FILES = 1500;

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walk(full));
    } else {
      out.push(full);
    }
  }
  return out;
}

export function checkDistSize(distDir: string): { files: number; totalBytes: number; firstDownloadBytes: number } {
  if (!fs.existsSync(distDir)) {
    throw new Error(`Dist directory not found: ${distDir}`);
  }
  const files = walk(distDir);
  let totalBytes = 0;
  let firstDownloadBytes = 0;

  for (const file of files) {
    const rel = path.relative(distDir, file).replace(/\\/g, '/');
    if (rel !== rel.toLowerCase()) {
      throw new Error(`Non-lowercase path in build: ${rel}`);
    }
    const size = fs.statSync(file).size;
    totalBytes += size;
    if (rel === 'index.html' || rel.endsWith('.js') || rel.endsWith('.css') || rel.endsWith('.woff2')) {
      firstDownloadBytes += size;
    }
  }

  if (files.length > MAX_FILES) {
    throw new Error(`Too many files: ${files.length} > ${MAX_FILES}`);
  }
  if (firstDownloadBytes > MAX_FIRST_DOWNLOAD_BYTES) {
    throw new Error(`First download too large: ${firstDownloadBytes} > ${MAX_FIRST_DOWNLOAD_BYTES}`);
  }
  if (totalBytes > MAX_TOTAL_BYTES) {
    throw new Error(`Total build too large: ${totalBytes} > ${MAX_TOTAL_BYTES}`);
  }

  return { files: files.length, totalBytes, firstDownloadBytes };
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('size-check.ts')) {
  const target = process.argv[2] ?? 'dist/none';
  const res = checkDistSize(target);
  console.log(
    `Size check OK (${target}): ${res.files} files, first=${(res.firstDownloadBytes / 1024).toFixed(1)} KB, total=${(res.totalBytes / 1024).toFixed(1)} KB`
  );
}

