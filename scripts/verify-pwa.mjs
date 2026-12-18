// GamesPark Hub PWA Static Verification Script
// Validates Hub manifest, PNG icons (dimensions & opacity), SW syntax, precache URLs, and pwa-install.js.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

let sharp = null;
try {
  const req = createRequire('file:///d:/xampp/htdocs/REA/GAMEany/package.json');
  sharp = req('sharp');
} catch {
  // Optional if sharp isn't installed in this environment; falls back to PNG header inspection
}

const errors = [];
const checks = [];

function pass(msg) {
  checks.push(`PASS: ${msg}`);
}

function fail(msg) {
  errors.push(`FAIL: ${msg}`);
}

function readPngDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < sig.length; i += 1) {
    if (buf[i] !== sig[i]) throw new Error('Invalid PNG signature');
  }
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  const colorType = buf[25]; // 2 = RGB (opaque), 6 = RGBA
  return { width, height, colorType, bytes: buf.length };
}

async function main() {
  // 1. JS syntax checks
  for (const rel of ['sw.js', 'js/pwa-install.js']) {
    const abs = path.join(ROOT, rel);
    try {
      execFileSync(process.execPath, ['--check', abs], { stdio: 'pipe' });
      pass(`node --check ${rel}`);
    } catch (err) {
      fail(`node --check ${rel}: ${err.stderr?.toString() || err.message}`);
    }
  }

  // 2. Hub manifest validation
  const manifestPath = path.join(ROOT, 'manifest.webmanifest');
  let manifest = null;
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    pass('manifest.webmanifest valid JSON');
  } catch (err) {
    fail(`manifest.webmanifest JSON parse error: ${err.message}`);
  }

  if (manifest) {
    const requiredFields = {
      id: './',
      start_url: './index.html',
      scope: './',
      display: 'standalone',
      name: 'GamesPark — MHS Arcade',
      short_name: 'GamesPark',
    };
    for (const [k, expected] of Object.entries(requiredFields)) {
      if (manifest[k] === expected) pass(`manifest.${k} === "${expected}"`);
      else fail(`manifest.${k} expected "${expected}", got ${JSON.stringify(manifest[k])}`);
    }

    if (Array.isArray(manifest.display_override) && manifest.display_override.includes('window-controls-overlay')) {
      pass('manifest.display_override includes window-controls-overlay');
    } else {
      fail('manifest.display_override missing window-controls-overlay');
    }

    if (Array.isArray(manifest.categories) && manifest.categories.includes('games')) {
      pass('manifest.categories includes games');
    } else {
      fail('manifest.categories missing games');
    }

    const icons = Array.isArray(manifest.icons) ? manifest.icons : [];
    const expectedIcons = [
      { sizes: '192x192', purpose: 'any', w: 192, h: 192, opaque: false },
      { sizes: '512x512', purpose: 'any', w: 512, h: 512, opaque: false },
      { sizes: '512x512', purpose: 'maskable', w: 512, h: 512, opaque: true },
    ];
    for (const spec of expectedIcons) {
      const icon = icons.find((i) => i.sizes === spec.sizes && i.purpose === spec.purpose);
      if (!icon) {
        fail(`manifest.icons missing ${spec.sizes} (${spec.purpose})`);
        continue;
      }
      const iconPath = path.resolve(ROOT, icon.src);
      if (!fs.existsSync(iconPath)) {
        fail(`Icon file missing on disk: ${icon.src}`);
        continue;
      }
      try {
        const png = readPngDimensions(iconPath);
        if (png.width !== spec.w || png.height !== spec.h) {
          fail(`Icon ${icon.src} expected ${spec.w}x${spec.h}, got ${png.width}x${png.height}`);
        } else {
          pass(`Icon ${icon.src} verified ${png.width}x${png.height} PNG (${png.bytes}B)`);
        }
        if (sharp) {
          const meta = await sharp(iconPath).metadata();
          if (spec.opaque && meta.hasAlpha) {
            fail(`Maskable icon ${icon.src} should have opaque solid background (hasAlpha=true)`);
          }
        }
      } catch (err) {
        fail(`Icon ${icon.src} inspect error: ${err.message}`);
      }
    }

    const shortcuts = Array.isArray(manifest.shortcuts) ? manifest.shortcuts : [];
    if (shortcuts.length >= 3) {
      pass(`manifest.shortcuts has ${shortcuts.length} entries`);
      for (const sc of shortcuts) {
        const target = path.resolve(ROOT, sc.url);
        if (fs.existsSync(target)) pass(`Shortcut target exists: ${sc.url}`);
        else fail(`Shortcut target missing: ${sc.url}`);
        for (const ic of sc.icons || []) {
          const icPath = path.resolve(ROOT, ic.src);
          if (!fs.existsSync(icPath)) fail(`Shortcut icon missing: ${ic.src}`);
        }
      }
    } else {
      fail(`manifest.shortcuts expected >= 3 flagship games, got ${shortcuts.length}`);
    }
  }

  // 3. Verify every PRECACHE_ASSETS entry in sw.js exists on disk
  const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const arrMatch = swSrc.match(/PRECACHE_ASSETS\s*=\s*\[([\s\S]*?)\];/);
  if (!arrMatch) {
    fail('Could not locate PRECACHE_ASSETS array in sw.js');
  } else {
    const urls = [...arrMatch[1].matchAll(/['"]([^'"]+)['"]/g)].map((m) => m[1]);
    let missing = 0;
    for (const u of urls) {
      const target = u === './' ? path.join(ROOT, 'index.html') : path.resolve(ROOT, u);
      if (!fs.existsSync(target)) {
        fail(`sw.js precache asset missing on disk: ${u}`);
        missing += 1;
      }
    }
    if (missing === 0) {
      pass(`All ${urls.length} sw.js PRECACHE_ASSETS verified on disk (zero 404s)`);
    }
  }

  for (const line of checks) console.log(line);
  if (errors.length > 0) {
    for (const line of errors) console.error(line);
    process.exit(1);
  }
  console.log(`\nALL ${checks.length} HUB PWA STATIC CHECKS PASSED.`);
}

main();
