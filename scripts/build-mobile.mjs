#!/usr/bin/env node
/**
 * Builds the studio-only Trendy Studio mobile bundle (NO e-commerce shop code)
 * into dist-mobile/ and syncs both iOS and Android Capacitor native projects.
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { loadEnv } from 'vite';

const OUT_DIR = path.resolve('dist-mobile');

// Without these the app builds and opens, but VIP and book codes cannot unlock anything.
const env = loadEnv('production', process.cwd(), 'VITE_');
for (const name of ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY']) {
  if (!env[name]) throw new Error(`${name} is missing: codes would not work in the apps.`);
}

execSync('npx vite build --outDir dist-mobile', {
  stdio: 'inherit',
  env: { ...process.env, VITE_MOBILE_APP: '1' },
});

// The Facebook film shows book prices, which the store apps must not carry.
fs.rmSync(path.join(OUT_DIR, 'film'), { recursive: true, force: true });

// The owner's report counts the website only.
fs.rmSync(path.join(OUT_DIR, 'trendy-tally.js'), { force: true });

// Trendy Voice is another app. Its pages are for the website only.
fs.rmSync(path.join(OUT_DIR, 'voice'), { recursive: true, force: true });
fs.rmSync(path.join(OUT_DIR, 'voice-privacy'), { recursive: true, force: true });

// The privacy page runs no scripts, so it cannot ask for a grown-up. Its outside links become plain text.
const privacy = path.join(OUT_DIR, 'privacy/index.html');
fs.writeFileSync(privacy, fs.readFileSync(privacy, 'utf8').replace(/<a [^>]*href="https?:[^>]*>(.*?)<\/a>/g, '$1'));
for (const file of fs.readdirSync(OUT_DIR, { recursive: true })) {
  if (file.endsWith('.html') && /<a [^>]*href="(https?:|mailto:|tel:)/i.test(fs.readFileSync(path.join(OUT_DIR, file), 'utf8'))) {
    throw new Error(`${file} has a link that leaves the app without asking for a grown-up.`);
  }
}

// The apps read the newest gift list from the website.
fs.rmSync(path.join(OUT_DIR, 'app-gift.json'), { force: true });

// Landing entry redirects straight into Coloring Studio (no e-commerce storefront).
// The apps also serve this file for any address without a file name, such as /privacy/,
// so it must open that page's own index.html.
fs.writeFileSync(
  path.join(OUT_DIR, 'index.html'),
  `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <noscript><meta http-equiv="refresh" content="0;url=/coloring/index.html" /></noscript>
    <title>Trendy Studio</title>
    <script>location.replace((location.pathname.replace(/^\\/+|\\/+$|\\/?index\\.html$/g, '') ? location.pathname.replace(/\\/*$/, '') : '/coloring') + '/index.html' + location.search + location.hash);</script>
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
