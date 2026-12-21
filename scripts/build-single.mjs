import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const outFile = path.join(root, 'TargetQuran-Single.html');

execSync('npx vite build', { stdio: 'inherit', cwd: root });

const indexPath = path.join(distDir, 'index.html');
if (!fs.existsSync(indexPath)) {
  throw new Error('dist/index.html not found after build.');
}

let html = fs.readFileSync(indexPath, 'utf8');

function resolveDistAsset(href) {
  const clean = href.replace(/^\.?\//, '');
  const full = path.join(distDir, clean);
  return fs.existsSync(full) ? full : null;
}

// 1. Inline local CSS links (preserve external Google Fonts links)
const cssRegex = /<link\b[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*\/?>/gi;
html = html.replace(cssRegex, (match, href) => {
  if (/^https?:\/\//i.test(href) || href.startsWith('//')) return match;
  const assetPath = resolveDistAsset(href);
  if (!assetPath) return match;
  const css = fs.readFileSync(assetPath, 'utf8').replace(/<\/style/gi, '<\\/style');
  return `<style>\n${css}\n</style>`;
});

// Wait: String.prototype.replace interprets $& / $$ ONLY when replacement is a string,
// NOT when replacement is a callback function returning a string! So returning `<style>...</style>` is safe!

// 2. Remove local modulepreload links (already inlined)
html = html.replace(/<link\b[^>]*rel=["']modulepreload["'][^>]*href=["']([^"']+)["'][^>]*\/?>/gi, (match, href) => {
  if (/^https?:\/\//i.test(href) || href.startsWith('//')) return match;
  return '';
});

// 3. Extract and inline local module scripts at the end of <body> so file:// & GitHub Pages work smoothly
const collectedInlineScripts = [];
const scriptRegex = /<script\b[^>]*src=["']([^"']+)["'][^>]*>\s*<\/script>/gi;
html = html.replace(scriptRegex, (match, src) => {
  if (/^https?:\/\//i.test(src) || src.startsWith('//')) return match;
  const assetPath = resolveDistAsset(src);
  if (!assetPath) return match;
  const js = fs.readFileSync(assetPath, 'utf8').replace(/<\/script/gi, '<\\/script');
  collectedInlineScripts.push(`<script type="module">\n${js}\n</script>`);
  return '';
});

if (collectedInlineScripts.length > 0) {
  const injection = `${collectedInlineScripts.join('\n')}\n</body>`;
  if (/<\/body>/i.test(html)) {
    html = html.replace(/<\/body>/i, () => injection);
  } else {
    html += '\n' + collectedInlineScripts.join('\n');
  }
}

fs.writeFileSync(outFile, html, 'utf8');
const kb = (fs.statSync(outFile).size / 1024).toFixed(1);
console.log(`Built standalone HTML: TargetQuran-Single.html (${kb} KB)`);
