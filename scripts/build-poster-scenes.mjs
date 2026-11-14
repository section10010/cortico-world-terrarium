import { build } from 'esbuild';
import { readFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const entry = fileURLToPath(import.meta.resolve('terrarium-renderer')), rendererDir = dirname(dirname(entry));
const metadata = JSON.parse(await readFile(join(rendererDir, 'package.json'), 'utf8'));
if (metadata.version !== '0.1.5') throw new Error('Review the poster soil compatibility patch before upgrading terrarium-renderer');
const license = await readFile(join(rendererDir, 'LICENSE'), 'utf8');
await mkdir(join(root, 'dist'), { recursive: true });
let patched = false;
await build({
  stdin: { contents: `export { renderLandFrame, renderWaterFrame } from 'terrarium-renderer';`, resolveDir: root, sourcefile: 'poster-static-scenes.js' },
  outfile: join(root, 'dist/poster-scenes.js'), bundle: true, format: 'esm', platform: 'neutral', target: 'es2022', treeShaking: true,
  banner: { js: `/*! Static scenes from terrarium-renderer ${metadata.version}.\n${license.trim()}\nLocal compatibility change: optional soilPresentation / soil.color. */` },
  plugins: [{ name: 'poster-soil-presentation', setup(builder) {
    builder.onLoad({ filter: /[\\/]terrarium-renderer[\\/]dist[\\/]scene\.js$/ }, async ({ path }) => {
      let source = await readFile(path, 'utf8');
      const fill = 'g.fillStyle = `rgba(36,91,107,${(cell?.moisture ?? 0) / 230})`;', shade = 'if ((cell?.daylight ?? 1) < .4) {';
      for (const text of [fill, shade]) if (source.split(text).length !== 2) throw new Error('Renderer soil code changed; review compatibility patch');
      source = source.replace(fill, "g.fillStyle = state.soilPresentation === 'moisture' ? cell.color : `rgba(36,91,107,${(cell?.moisture ?? 0) / 230})`;")
        .replace(shade, "if (state.soilPresentation !== 'moisture' && (cell?.daylight ?? 1) < .4) {");
      patched = true;
      return { contents: source, loader: 'js' };
    });
  } }],
});
if (!patched) throw new Error('Renderer soil compatibility patch was not applied');
