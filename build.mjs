import * as esbuild from 'esbuild';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const serve = process.argv.includes('--serve');
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
cpSync('src/index.html', 'dist/index.html');
cpSync('public', 'dist', { recursive: true });
writeFileSync('dist/licenses.txt', ['three', '@fontsource/baloo-tamma-2'].map((n) => `${n}\n\n${readFileSync(`node_modules/${n}/LICENSE`, 'utf8')}`).join('\n\n'));
writeFileSync('dist/vercel.json', JSON.stringify({ regions: ['bom1'] })); // run the leaderboard in Mumbai, next to its database
const options = {
  absWorkingDir: process.cwd(),
  entryPoints: [{ in: 'src/main.js', out: 'game' }, { in: 'src/game.css', out: 'game' }], outdir: 'dist', bundle: true, format: 'esm', minify: !serve,
  loader: { '.woff2': 'file', '.woff': 'empty' }, assetNames: 'fonts/[name]', logLevel: 'info',
};
const api = { absWorkingDir: process.cwd(), entryPoints: { scores: 'server/api.js' }, outdir: 'dist/api', outExtension: { '.js': '.mjs' }, bundle: true, format: 'esm', platform: 'node', target: 'node20', logLevel: 'warning' };
if (serve) {
  const c = await esbuild.context(options);
  await c.watch();
  const files = await c.serve({ servedir: 'dist', port: 5197, host: '127.0.0.1' });
  // The page and a pretend leaderboard, kept in memory, on one port.
  const { makeBoard, memory } = await import('./server/scores.js');
  const board = makeBoard(memory());
  http.createServer(async (req, res) => {
    if (req.url.startsWith('/api/scores')) {
      let text = ''; for await (const chunk of req) text += chunk;
      let body = null; try { body = JSON.parse(text); } catch { /* a GET */ }
      const [status, out] = await board(req.method, body, req.headers['x-player'], 'local');
      res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(out));
    } else req.pipe(http.request({ host: '127.0.0.1', port: files.port, path: req.url, method: req.method, headers: req.headers }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); }));
  }).listen(5196);
} else await Promise.all([esbuild.build(options), esbuild.build(api)]);
