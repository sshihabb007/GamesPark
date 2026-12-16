#!/usr/bin/env node
// Sync standalone HTML5 web builds and signed Android APKs from sibling source repositories
// into the unified MHS Arcade Game Hub without copying .git repos, keystores, or Gradle caches.
//
// Usage:
//   node scripts/sync-games.mjs
//   node scripts/sync-games.mjs --dry-run

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const HUB_ROOT = path.resolve(__dirname, '..');
const WORKSPACE_PARENT = path.resolve(HUB_ROOT, '..');
const DRY_RUN = process.argv.includes('--dry-run');

const BLOCKED_NAMES = new Set(['.git', 'node_modules', '.DS_Store', 'Thumbs.db']);
const BLOCKED_EXTS = new Set(['.jks', '.keystore', '.p12', '.pem', '.key']);

const SOURCES = [
  {
    id: 'super-mario',
    label: 'Super Mario: Prism Kingdom',
    srcWeb: path.join(WORKSPACE_PARENT, 'SuperMario', 'game'),
    srcApk: path.join(WORKSPACE_PARENT, 'SuperMario', 'dist', 'SuperMario-v1.0.0.apk'),
    apkName: 'SuperMario-v1.0.0.apk',
  },
  {
    id: 'space-shoot-math',
    label: 'SpaceShootMath',
    srcWeb: path.join(WORKSPACE_PARENT, 'SpaceShootMath', 'game'),
    srcApk: path.join(WORKSPACE_PARENT, 'SpaceShootMath', 'dist', 'SpaceShootMath-v1.0.0.apk'),
    apkName: 'SpaceShootMath-v1.0.0.apk',
  },
  {
    id: 'dhaka-999',
    label: 'Dhaka 999: N3 Ambulance Rush',
    srcWeb: path.join(WORKSPACE_PARENT, 'CarAmbu', 'game'),
    srcApk: path.join(WORKSPACE_PARENT, 'CarAmbu', 'dist', 'Dhaka999-AmbulanceRush.apk'),
    apkName: 'Dhaka999-AmbulanceRush.apk',
  },
];

function isSafeEntry(name) {
  if (BLOCKED_NAMES.has(name)) return false;
  if (BLOCKED_EXTS.has(path.extname(name).toLowerCase())) return false;
  return true;
}

function copyTree(srcDir, dstDir) {
  let fileCount = 0;
  let totalBytes = 0;
  if (!DRY_RUN) fs.mkdirSync(dstDir, { recursive: true });

  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (!isSafeEntry(entry.name)) continue;
    const srcPath = path.join(srcDir, entry.name);
    const dstPath = path.join(dstDir, entry.name);
    if (entry.isDirectory()) {
      const sub = copyTree(srcPath, dstPath);
      fileCount += sub.fileCount;
      totalBytes += sub.totalBytes;
    } else if (entry.isFile()) {
      const size = fs.statSync(srcPath).size;
      if (!DRY_RUN) fs.copyFileSync(srcPath, dstPath);
      fileCount += 1;
      totalBytes += size;
    }
  }
  return { fileCount, totalBytes };
}

function fmtSize(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

console.log(`MHS Arcade Sync ${DRY_RUN ? '(DRY RUN)' : ''}`);
console.log(`Hub root: ${HUB_ROOT}\n`);

const downloadsDir = path.join(HUB_ROOT, 'downloads');
if (!DRY_RUN) fs.mkdirSync(downloadsDir, { recursive: true });

let syncedCount = 0;
for (const item of SOURCES) {
  const dstWeb = path.join(HUB_ROOT, 'games', item.id);
  const dstApk = path.join(downloadsDir, item.apkName);

  if (!fs.existsSync(item.srcWeb)) {
    console.warn(`[SKIP] ${item.label}: source web folder not found (${item.srcWeb})`);
    continue;
  }

  if (!DRY_RUN) {
    fs.rmSync(dstWeb, { recursive: true, force: true });
  }
  const { fileCount, totalBytes } = copyTree(item.srcWeb, dstWeb);

  let apkStatus = 'missing';
  if (fs.existsSync(item.srcApk)) {
    const apkBytes = fs.statSync(item.srcApk).size;
    if (!DRY_RUN) fs.copyFileSync(item.srcApk, dstApk);
    apkStatus = `${item.apkName} (${fmtSize(apkBytes)})`;
  }

  console.log(`[OK] ${item.label}`);
  console.log(`     Web: games/${item.id}/ (${fileCount} files, ${fmtSize(totalBytes)})`);
  console.log(`     APK: ${apkStatus}`);
  syncedCount += 1;
}

console.log(`\nDone. Synced ${syncedCount}/${SOURCES.length} games${DRY_RUN ? ' (dry run — no files written)' : ''}.`);
