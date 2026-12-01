import { describe, expect, it } from 'vitest';
import {
  base64UrlDecode,
  base64UrlEncode,
  deriveContentKeys,
  encryptPushPayload,
  generateVapidKeys,
  sendWebPush,
  vapidAuthorization,
} from './web-push';

/** Un «navegador» de prueba: genera sus llaves y descifra lo que le llega. */
const fakeBrowser = async () => {
  const pair = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
    'deriveBits',
  ])) as CryptoKeyPair;
  const publicRaw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const auth = crypto.getRandomValues(new Uint8Array(16));
  const subscription = {
    endpoint: 'https://web.push.apple.com/abc',
    p256dh: base64UrlEncode(publicRaw),
    auth: base64UrlEncode(auth),
  };
  const decrypt = async (body: Uint8Array): Promise<string> => {
    const salt = body.slice(0, 16);
    const keyLength = body[20] ?? 0;
    const senderPublic = body.slice(21, 21 + keyLength);
    const ciphertext = body.slice(21 + keyLength);
    const senderKey = await crypto.subtle.importKey(
      'raw',
      senderPublic,
      { name: 'ECDH', namedCurve: 'P-256' },
      false,
      [],
    );
    const ecdhSecret = new Uint8Array(
      await crypto.subtle.deriveBits({ name: 'ECDH', public: senderKey }, pair.privateKey, 256),
    );
    const { cek, nonce } = await deriveContentKeys({
      ecdhSecret,
      authSecret: auth,
      receiverPublic: publicRaw,
      senderPublic,
      salt,
    });
    const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']);
    const plain = new Uint8Array(
      await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, key, ciphertext),
    );
    expect(plain.at(-1)).toBe(2);
    return new TextDecoder().decode(plain.slice(0, -1));
  };
  return { subscription, decrypt };
};

describe('Web Push', () => {
  it('el navegador descifra el aviso (aes128gcm)', async () => {
    const browser = await fakeBrowser();
    const body = await encryptPushPayload(browser.subscription, '{"title":"Hormiga"}');
    expect(new DataView(body.buffer).getUint32(16)).toBe(4096);
    expect(await browser.decrypt(body)).toBe('{"title":"Hormiga"}');
  });

  it('firma VAPID verificable con la llave pública', async () => {
    const keys = await generateVapidKeys();
    expect(base64UrlDecode(keys.publicKey)).toHaveLength(65);
    const header = await vapidAuthorization(
      'https://web.push.apple.com/abc',
      keys,
      'https://nido.test',
      1_000,
    );
    const [, token = '', publicKey = ''] = /^vapid t=([^,]+), k=(.+)$/.exec(header) ?? [];
    const [head = '', claims = '', signature = ''] = token.split('.');
    expect(JSON.parse(new TextDecoder().decode(base64UrlDecode(claims)))).toEqual({
      aud: 'https://web.push.apple.com',
      exp: 1_000 + 43_200,
      sub: 'https://nido.test',
    });
    const verifyKey = await crypto.subtle.importKey(
      'raw',
      base64UrlDecode(publicKey),
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    );
    const valid = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      verifyKey,
      base64UrlDecode(signature),
      new TextEncoder().encode(`${head}.${claims}`),
    );
    expect(valid).toBe(true);
  });

  it('una suscripción vencida (410) se reporta como «gone»', async () => {
    const browser = await fakeBrowser();
    const keys = await generateVapidKeys();
    const fakeFetch = (async () => new Response(null, { status: 410 })) as unknown as typeof fetch;
    expect(
      await sendWebPush(browser.subscription, 'hola', keys, 'https://nido.test', fakeFetch),
    ).toBe('gone');
  });
});
