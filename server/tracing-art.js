import { resolve } from 'node:path';
import sharp from 'sharp';
import { PICTURES } from '../src/coloring/catalog.js';

// Only the first guide travels with DrawStudio. Other guides are fetched on demand.
export function tracingArt() {
  let build = false;
  return {
    name: 'trendy-tracing-art',
    configResolved(config) {
      build = config.command === 'build';
    },
    resolveId(id) {
      if (id === 'virtual:tracing-art') return '\0' + id;
    },
    async load(id) {
      if (id !== '\0virtual:tracing-art') return;
      const entries = [];
      for (const { artId } of PICTURES) {
        const path = resolve('public/coloring-art', artId + '.png');
        this.addWatchFile(path);
        const key = JSON.stringify(artId);
        if (!build && entries.length) {
          entries.push(key + ': "/coloring-art/' + artId + '.png"');
          continue;
        }
        const source = await sharp(path).resize(900, 900, {
          fit: 'inside', withoutEnlargement: true,
        }).webp({ quality: 90 }).toBuffer();
        if (!entries.length) {
          entries.push(key + ': "data:image/webp;base64,' + source.toString('base64') + '"');
        } else {
          const ref = this.emitFile({ type: 'asset', name: 'trace-' + artId + '.webp', source });
          entries.push(key + ': import.meta.ROLLUP_FILE_URL_' + ref);
        }
      }
      return 'export default {' + entries.join(',') + '};';
    },
  };
}
