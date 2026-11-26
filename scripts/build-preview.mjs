// Builds a framework-free static copy of the site into ./preview
// (index.html + app.js + app.css, all relative paths) — handy for quick
// sharing or dropping onto any static host. The Next.js app is the real build.
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

mkdirSync('preview', { recursive: true });

await build({
  entryPoints: ['src/preview.tsx'],
  bundle: true,
  minify: true,
  format: 'esm',
  target: 'es2020',
  jsx: 'automatic',
  outfile: 'preview/app.js',
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'info',
});

execFileSync('npx', ['@tailwindcss/cli', '-i', 'src/app/globals.css', '-o', 'preview/app.css', '--minify'], { stdio: 'inherit' });

writeFileSync('preview/index.html', `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#021019">
<title>Midhula Farm Hut — Ornamental Fish</title>
<meta name="description" content="Discover the beauty beneath the water. Explore ornamental fish from Midhula Farm Hut and order on WhatsApp.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@300..700&family=Instrument+Serif:ital@0;1&display=swap">
<link rel="stylesheet" href="./app.css">
</head>
<body>
<div id="root"></div>
<script type="module" src="./app.js"></script>
</body>
</html>
`);
console.log('Static preview written to ./preview');
