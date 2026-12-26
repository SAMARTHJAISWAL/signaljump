import * as esbuild from 'esbuild';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const serve = process.argv.includes('--serve');
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
cpSync('src/index.html', 'dist/index.html');
cpSync('public', 'dist', { recursive: true });
writeFileSync('dist/licenses.txt', ['three', '@fontsource/baloo-tamma-2'].map((n) => `${n}\n\n${readFileSync(`node_modules/${n}/LICENSE`, 'utf8')}`).join('\n\n'));
const options = {
  absWorkingDir: process.cwd(),
  entryPoints: [{ in: 'src/main.js', out: 'game' }, { in: 'src/game.css', out: 'game' }], outdir: 'dist', bundle: true, format: 'esm', minify: !serve,
  loader: { '.woff2': 'file', '.woff': 'empty' }, assetNames: 'fonts/[name]', logLevel: 'info',
};
if (serve) {
  const c = await esbuild.context(options);
  await c.watch();
  await c.serve({ servedir: 'dist', port: 5196 });
} else await esbuild.build(options);
