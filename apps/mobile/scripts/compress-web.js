#!/usr/bin/env node
/**
 * Writes a brotli copy (`<file>.js.br`) next to every script of the web export. nginx has no brotli
 * module on the server, so it hands out these ready files (docs/ops/ai-budget-app.nginx.conf).
 *
 * Usage: node scripts/compress-web.js dist
 */
const fs = require('fs');
const path = require('path');
const { promisify } = require('util');
const zlib = require('zlib');

const brotli = promisify(zlib.brotliCompress);

async function main() {
  const dir = path.join(process.argv[2] || 'dist', '_expo', 'static', 'js', 'web');
  const files = fs.readdirSync(dir).filter((name) => name.endsWith('.js'));
  if (files.length === 0) throw new Error(`no scripts in ${dir}`);

  let raw = 0;
  let packed = 0;
  await Promise.all(
    files.map(async (name) => {
      const source = await fs.promises.readFile(path.join(dir, name));
      const out = await brotli(source, {
        params: {
          [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
          [zlib.constants.BROTLI_PARAM_SIZE_HINT]: source.length,
        },
      });
      await fs.promises.writeFile(path.join(dir, `${name}.br`), out);
      raw += source.length;
      packed += out.length;
    }),
  );
  console.log(`brotli: ${files.length} scripts, ${raw} -> ${packed} bytes`);
}

main().catch((e) => {
  console.error(`ERROR: ${e.message}`);
  process.exit(1);
});
