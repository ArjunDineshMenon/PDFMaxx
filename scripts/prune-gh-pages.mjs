import { rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = join(__dirname, '..', 'out');

const webappOnlyPaths = ['app', 'recipes', 'tools', 'workers', 'sw.js', 'manifest.json'];

for (const rel of webappOnlyPaths) {
  const full = join(outDir, rel);
  if (existsSync(full)) {
    rmSync(full, { recursive: true, force: true });
    console.log(`Pruned ${rel} from GitHub Pages output`);
  }
}
