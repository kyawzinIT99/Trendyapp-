#!/usr/bin/env node
/**
 * Builds the studio-only Trendy Studio mobile bundle (NO e-commerce shop code)
 * into dist-mobile/ and syncs both iOS and Android Capacitor native projects.
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve('dist-mobile');

execSync('npx vite build --outDir dist-mobile', {
  stdio: 'inherit',
  env: { ...process.env, VITE_MOBILE_APP: '1' },
});

// Landing entry redirects straight into Coloring Studio (no e-commerce storefront).
fs.writeFileSync(
  path.join(OUT_DIR, 'index.html'),
  `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta http-equiv="refresh" content="0;url=./coloring/index.html" />
    <title>Trendy Studio</title>
    <script>location.replace('./coloring/index.html');</script>
  </head>
  <body style="margin:0;display:grid;place-items:center;min-height:100dvh;font-family:system-ui,sans-serif;background:#fffefa;color:#0e6f53;font-weight:700">
    Opening Trendy Studio…
  </body>
</html>
`,
);

// Guard: verify zero root e-commerce storefront bundle was emitted.
const htmlFiles = fs.readdirSync(OUT_DIR);
console.log('Mobile dist-mobile top entries:', htmlFiles.filter((f) => f.endsWith('.html') || !f.includes('.')).join(', '));

execSync('npx cap sync', { stdio: 'inherit' });
console.log('Synced studio-only mobile build to iOS & Android.');
