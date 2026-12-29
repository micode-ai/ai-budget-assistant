import { lookup as dnsLookup, type LookupAddress } from 'dns';
import { request } from 'https';
import { BlockList, isIP, type LookupFunction } from 'net';

/** Why a download was refused, as a stable code the caller can show. */
export class PublicFetchError extends Error {
  constructor(readonly code: 'url_invalid' | 'url_blocked' | 'url_unreachable' | 'url_status' | 'file_too_large') {
    super(code);
  }
}

/** Everything that is not the public internet: private, loopback, link-local (cloud metadata), reserved. */
const blocked = new BlockList();
for (const [net, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15],
  ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) blocked.addSubnet(net, bits, 'ipv4');
const publicV6 = new BlockList();
publicV6.addSubnet('2000::', 3, 'ipv6');
// Inside 2000::/3 but not plain hosts: Teredo, documentation and 6to4 (which embeds any IPv4 address).
for (const [net, bits] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16]] as const) blocked.addSubnet(net, bits, 'ipv6');

export function isPublicAddress(ip: string): boolean {
  const family = isIP(ip);
  if (family === 4) return !blocked.check(ip, 'ipv4');
  // Only global unicast passes, which also refuses ::1, fc00::/7, fe80::/10 and IPv4-mapped forms.
  if (family === 6) return publicV6.check(ip, 'ipv6') && !blocked.check(ip, 'ipv6');
  return false;
}

/**
 * Resolves for the socket itself, so the checked address is the one connected to: checking the name
 * first and letting the client resolve again would let a changing DNS answer through.
 */
const publicLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, '', 0);
    const list = addresses as LookupAddress[];
    if (list.length === 0 || !list.every((a) => isPublicAddress(a.address))) {
      return callback(new PublicFetchError('url_blocked') as NodeJS.ErrnoException, '', 0);
    }
    if ((options as { all?: boolean }).all) return (callback as unknown as (e: null, a: LookupAddress[]) => void)(null, list);
    callback(null, list[0].address, list[0].family);
  });
};

/** Checks the parts of the address that need no DNS. */
export function parsePublicHttpsUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new PublicFetchError('url_invalid');
  }
  if (url.protocol !== 'https:' || url.username || url.password) throw new PublicFetchError('url_invalid');
  if (url.port && url.port !== '443') throw new PublicFetchError('url_blocked');
  // A literal address never reaches `lookup`, so it is checked here.
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (isIP(host) && !isPublicAddress(host)) throw new PublicFetchError('url_blocked');
  return url;
}

const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 8000;

/**
 * Downloads a file from an address a user (or their assistant) supplied. https on port 443, public
 * addresses only, at every redirect; size and total time are capped. Sends no cookies or credentials.
 */
export async function fetchPublicFile(raw: string, maxBytes: number): Promise<Buffer> {
  const deadline = Date.now() + TIMEOUT_MS;
  let url = parsePublicHttpsUrl(raw);
  for (let hop = 0; ; hop++) {
    const res = await getOnce(url, maxBytes, Math.max(1, deadline - Date.now()));
    if (Buffer.isBuffer(res)) return res;
    if (hop >= MAX_REDIRECTS) throw new PublicFetchError('url_status');
    let next: string;
    try {
      next = new URL(res.location, url).toString();
    } catch {
      throw new PublicFetchError('url_invalid');
    }
    url = parsePublicHttpsUrl(next);
  }
}

function getOnce(url: URL, maxBytes: number, timeoutMs: number): Promise<Buffer | { location: string }> {
  return new Promise((resolve, reject) => {
    const fail = (err: unknown) => {
      clearTimeout(timer);
      req.destroy();
      reject(err instanceof PublicFetchError ? err : new PublicFetchError('url_unreachable'));
    };
    const req = request(
      url,
      { method: 'GET', lookup: publicLookup, agent: false, headers: { Accept: 'image/jpeg,image/png,image/webp', 'User-Agent': 'Mozilla/5.0 (compatible; image-fetch)' } },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400 && res.headers.location) {
          clearTimeout(timer);
          resolve({ location: res.headers.location });
          req.destroy();
          return;
        }
        if (status !== 200) return fail(new PublicFetchError('url_status'));
        if (Number(res.headers['content-length']) > maxBytes) return fail(new PublicFetchError('file_too_large'));
        const chunks: Buffer[] = [];
        let size = 0;
        res.on('data', (c: Buffer) => {
          size += c.length;
          if (size > maxBytes) return fail(new PublicFetchError('file_too_large'));
          chunks.push(c);
        });
        res.on('end', () => {
          clearTimeout(timer);
          resolve(Buffer.concat(chunks));
        });
        res.on('error', fail);
      },
    );
    const timer = setTimeout(() => fail(new PublicFetchError('url_unreachable')), timeoutMs);
    req.on('error', fail);
    req.end();
  });
}
