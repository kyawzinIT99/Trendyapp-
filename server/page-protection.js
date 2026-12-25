import { createHash } from 'node:crypto';

// GitHub Pages cannot send security headers, so each page carries its own rules:
// only our scripts run, and pages talk only to the services Trendy uses.
// WebAssembly is allowed for the on-device photo background remover.
const CONNECT = [
  "'self'", 'blob:', 'data:',
  'https://ieromrzmwnnhvxufjyqq.supabase.co',
  'https://n8n-al8a.srv1707349.hstgr.cloud',
  'https://generativelanguage.googleapis.com', 'wss://generativelanguage.googleapis.com',
];

export function pagePolicy(html) {
  const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*application\/ld\+json)[^>]*>([\s\S]*?)<\/script>/g)]
    .map(([, code]) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`);
  return [
    "default-src 'self'",
    ['script-src', "'self'", "'wasm-unsafe-eval'", 'https://telegram.org', ...inline].join(' '),
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "media-src 'self' data: blob:",
    "worker-src 'self' blob:",
    'connect-src ' + CONNECT.join(' '),
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
}

export function protectPage(html) {
  return html.replace(/<meta charset="UTF-8" ?\/?>/i, tag => `${tag}
  <meta http-equiv="Content-Security-Policy" content="${pagePolicy(html)}">`)
    .replace(/<title>/, tag => html.includes('name="referrer"') ? tag : `<meta name="referrer" content="strict-origin-when-cross-origin">\n  ${tag}`);
}

export function pageProtection() {
  return {
    name: 'trendy-page-protection',
    apply: 'build',
    transformIndexHtml: { order: 'post', handler: protectPage },
  };
}
