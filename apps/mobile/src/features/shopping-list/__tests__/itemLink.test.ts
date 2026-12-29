import { linkHost, parseLinkInput, splitPastedLink } from '../itemLink';

describe('parseLinkInput', () => {
  it('empty is no link, a bare address gets https', () => {
    expect(parseLinkInput('  ')).toBeNull();
    expect(parseLinkInput('allegro.pl/oferta/1')).toBe('https://allegro.pl/oferta/1');
    expect(parseLinkInput('http://shop.pl:8080/a?b=1#c')).toBe('http://shop.pl:8080/a?b=1#c');
  });

  it.each(['lamp', 'two words.pl', 'javascript:alert(1)', 'file:///etc/passwd', 'ftp://shop.pl/a', 'https://', 'https://localhost/a', 'https://shop.pl:99999/a', `https://${'a'.repeat(64)}.pl`, `https://shop.pl/${'a'.repeat(2050)}`])(
    'refuses %s',
    (text) => expect(parseLinkInput(text)).toBeUndefined(),
  );
});

it('linkHost names the site and never accepts another scheme', () => {
  expect(linkHost('https://www.allegro.pl/x')).toBe('allegro.pl');
  expect(linkHost('javascript:alert(1)')).toBeNull();
  expect(linkHost(null)).toBeNull();
});

describe('splitPastedLink', () => {
  it.each([
    ['Milk', { label: 'Milk', linkUrl: null }],
    ['Lamp E27 https://shop.pl/123', { label: 'Lamp E27', linkUrl: 'https://shop.pl/123' }],
    ['Lamp - https://shop.pl/123.', { label: 'Lamp', linkUrl: 'https://shop.pl/123' }],
    ['See (https://shop.pl/123) now', { label: 'See ( ) now', linkUrl: 'https://shop.pl/123' }],
    ['https://www.shop.pl/123', { label: 'shop.pl', linkUrl: 'https://www.shop.pl/123' }],
    ['milk 3.2', { label: 'milk 3.2', linkUrl: null }],
  ])('%s', (text, expected) => expect(splitPastedLink(text)).toEqual(expected));
});
