import { build } from 'esbuild'; import fs from 'fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2020', loader: { '.mp3': 'binary' }, legalComments: 'none' });
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
fs.writeFileSync('index.html', fs.readFileSync('src/page.html', 'utf8').replace('/*APP*/', () => js)); console.log('index.html', (fs.statSync('index.html').size / 1e6).toFixed(2), 'MB');
