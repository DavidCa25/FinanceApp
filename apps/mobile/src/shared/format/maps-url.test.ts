import { mapsUrl } from './maps-url';

test('liga de Apple Maps con el nombre del comercio', () => {
  expect(mapsUrl(19.43, -99.16, 'Starbucks Reforma')).toBe(
    'https://maps.apple.com/?ll=19.43,-99.16&q=Starbucks%20Reforma',
  );
});
