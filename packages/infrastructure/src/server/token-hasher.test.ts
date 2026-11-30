import { describe, expect, it } from 'vitest';
import { sha256Hex } from './token-hasher';

describe('sha256Hex', () => {
  it('coincide con el hash que guarda Postgres (pgcrypto) al crear el token', async () => {
    // select encode(extensions.digest('nido_prueba', 'sha256'), 'hex')
    expect(await sha256Hex('nido_prueba')).toBe(
      'e9dde3910cb14a4c826bcfea1dacd64f183b5a3bdeb066a11c9a0e527fc945c7',
    );
  });
});
