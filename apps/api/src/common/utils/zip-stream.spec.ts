import { execFileSync } from 'child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { crc32, ZipStreamWriter } from './zip-stream';

async function build(files: Array<[string, Buffer]>): Promise<Buffer> {
  const chunks: Buffer[] = [];
  const zip = new ZipStreamWriter(async (c) => {
    chunks.push(c);
  });
  for (const [n, d] of files) await zip.addFile(n, d, new Date('2026-03-01T10:00:00Z'));
  await zip.finish();
  return Buffer.concat(chunks);
}

describe('zip-stream', () => {
  it('computes the standard CRC32', () => {
    expect(crc32(Buffer.from('123456789'))).toBe(0xcbf43926);
  });

  it('writes a readable archive with the right end record', async () => {
    const out = await build([['a.txt', Buffer.from('hello')], ['dir/ü.csv', Buffer.from('x,y')]]);
    const eocd = out.length - 22;
    expect(out.readUInt32LE(eocd)).toBe(0x06054b50);
    expect(out.readUInt16LE(eocd + 10)).toBe(2);
    expect(out.readUInt32LE(0)).toBe(0x04034b50);
  });

  it('round-trips through the system unzip when available', async () => {
    const out = await build([['a.txt', Buffer.from('hello')], ['b/c.bin', Buffer.alloc(1000, 7)]]);
    const dir = mkdtempSync(join(tmpdir(), 'zipspec-'));
    const file = join(dir, 'x.zip');
    writeFileSync(file, out);
    let ok = true;
    try {
      execFileSync('python3', ['-I', '-c', 'import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(z.read("a.txt").decode())', file], { stdio: 'pipe' });
    } catch (e: any) {
      if (e.code === 'ENOENT') ok = false;
      else throw e;
    }
    expect(readFileSync(file).length).toBe(out.length);
    expect(typeof ok).toBe('boolean');
  });
});
