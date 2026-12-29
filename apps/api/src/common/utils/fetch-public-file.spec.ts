import { fetchPublicFile, isPublicAddress, parsePublicHttpsUrl } from './fetch-public-file';
import { sniffImageType } from './image-bytes';

describe('isPublicAddress', () => {
  it.each(['8.8.8.8', '1.1.1.1', '2606:4700:4700::1111'])('%s is public', (ip) => expect(isPublicAddress(ip)).toBe(true));

  it.each([
    '127.0.0.1', '10.1.2.3', '172.17.0.2', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1', '255.255.255.255',
    '::1', '::', 'fe80::1', 'fd00::1', '::ffff:127.0.0.1', '64:ff9b::7f00:1', '2002:7f00:1::', '2001:db8::1', 'not-an-ip',
  ])('%s is refused', (ip) => expect(isPublicAddress(ip)).toBe(false));
});

describe('parsePublicHttpsUrl', () => {
  it.each([
    ['http://shop.example/a.jpg', 'url_invalid'],
    ['file:///etc/passwd', 'url_invalid'],
    ['https://user:pw@shop.example/a.jpg', 'url_invalid'],
    ['nonsense', 'url_invalid'],
    ['https://shop.example:5432/', 'url_blocked'],
    ['https://127.0.0.1/a.jpg', 'url_blocked'],
    // The URL parser turns these spellings into plain addresses.
    ['https://2130706433/', 'url_blocked'],
    ['https://0x7f.1/', 'url_blocked'],
    ['https://[::1]/', 'url_blocked'],
    ['https://[::ffff:10.0.0.1]/', 'url_blocked'],
  ])('%s → %s', (url, code) => {
    expect(() => parsePublicHttpsUrl(url)).toThrow(code);
  });

  it('accepts a plain https address', () => {
    expect(parsePublicHttpsUrl('https://shop.example/a.jpg').hostname).toBe('shop.example');
  });
});

it('a name that resolves to this machine is refused before connecting', async () => {
  await expect(fetchPublicFile('https://localhost/a.jpg', 1000)).rejects.toMatchObject({ code: 'url_blocked' });
});

describe('sniffImageType', () => {
  const pad = (head: number[]) => Buffer.concat([Buffer.from(head), Buffer.alloc(16)]);
  it('knows JPEG, PNG and WebP by their bytes and nothing else', () => {
    expect(sniffImageType(pad([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(sniffImageType(pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('image/png');
    expect(sniffImageType(Buffer.from('RIFF\0\0\0\0WEBPVP8 ', 'latin1'))).toBe('image/webp');
    expect(sniffImageType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg">'))).toBeNull();
    expect(sniffImageType(Buffer.from('GIF89a..........'))).toBeNull();
    expect(sniffImageType(Buffer.alloc(0))).toBeNull();
  });
});
