import {
  base32Decode,
  base32Encode,
  generateRecoveryCodes,
  hashRecoveryCode,
  matchTotpStep,
  totpAt,
  buildOtpauthUri,
} from './totp.util';

// RFC 6238 appendix B, SHA-1: ASCII secret "12345678901234567890", last six digits.
const SECRET = base32Encode(Buffer.from('12345678901234567890'));

describe('totp.util', () => {
  it.each([
    [59, '287082'],
    [1111111109, '081804'],
    [1234567890, '005924'],
    [2000000000, '279037'],
  ])('matches the RFC 6238 vector at t=%i', (seconds, code) => {
    expect(totpAt(SECRET, Math.floor(seconds / 30))).toBe(code);
  });

  it('round-trips base32', () => {
    expect(base32Decode(SECRET).toString()).toBe('12345678901234567890');
  });

  it('accepts one step of drift and no more', () => {
    const now = 1_000_000 * 30 * 1000;
    expect(matchTotpStep(SECRET, totpAt(SECRET, 999_999), now)).toBe(999_999);
    expect(matchTotpStep(SECRET, totpAt(SECRET, 1_000_001), now)).toBe(1_000_001);
    expect(matchTotpStep(SECRET, totpAt(SECRET, 999_998), now)).toBeNull();
    expect(matchTotpStep(SECRET, 'abcdef', now)).toBeNull();
  });

  it('generates ten distinct recovery codes and hashes them ignoring case and dashes', () => {
    const codes = generateRecoveryCodes();
    expect(new Set(codes).size).toBe(10);
    expect(codes[0]).toMatch(/^([A-Z2-7]{4}-){3}[A-Z2-7]{4}$/);
    expect(hashRecoveryCode(codes[0].toLowerCase().replace(/-/g, ''))).toBe(hashRecoveryCode(codes[0]));
  });

  it('builds an otpauth URI', () => {
    expect(buildOtpauthUri('ABC', 'a+b@x.pl')).toBe(
      'otpauth://totp/AI%20Budget:a%2Bb%40x.pl?secret=ABC&issuer=AI%20Budget&algorithm=SHA1&digits=6&period=30',
    );
  });
});
