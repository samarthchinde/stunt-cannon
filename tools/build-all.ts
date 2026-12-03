import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import { checkDistSize } from './size-check';

const ALL_PLATFORMS = ['none', 'poki', 'crazygames'] as const;

function parsePlatforms(): string[] {
  const idx = process.argv.indexOf('--platform');
  if (idx !== -1 && process.argv[idx + 1]) {
    const val = process.argv[idx + 1]!;
    return val === 'all' ? [...ALL_PLATFORMS] : [val];
  }
  return [process.env.VITE_PLATFORM ?? 'none'];
}

function addDirToZip(zip: JSZip, dir: string, base: string): void {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(base, full).replace(/\\/g, '/');
    if (entry.isDirectory()) {
      addDirToZip(zip, full, base);
    } else {
      zip.file(rel, fs.readFileSync(full));
    }
  }
}

async function main(): Promise<void> {
  const platforms = parsePlatforms();
  fs.mkdirSync(path.resolve('zips'), { recursive: true });

  for (const p of platforms) {
    console.log(`\n=== Building platform: ${p} ===`);
    execSync('npx vite build', {
      stdio: 'inherit',
      env: { ...process.env, VITE_PLATFORM: p }
    });

    const distDir = path.resolve('dist', p);
    const stats = checkDistSize(distDir);
    console.log(
      `[size-check] ${p}: ${stats.files} files | first=${(stats.firstDownloadBytes / 1024).toFixed(1)} KB | total=${(stats.totalBytes / 1024).toFixed(1)} KB`
    );

    const zip = new JSZip();
    addDirToZip(zip, distDir, distDir);
    const buf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 9 } });
    const zipPath = path.resolve('zips', `stunt-cannon-${p}.zip`);
    fs.writeFileSync(zipPath, buf);
    console.log(`[zip] ${zipPath} (${(buf.length / 1024).toFixed(1)} KB)`);
  }
}

void main();

