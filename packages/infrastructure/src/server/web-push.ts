/**
 * Web Push sin dependencias (solo WebCrypto, funciona en Deno y Node):
 * cifrado `aes128gcm` (RFC 8291) y autenticación VAPID (RFC 8292).
 */

export interface VapidKeys {
  /** Llave pública P-256 sin comprimir, en base64url (la que usa el navegador al suscribirse). */
  readonly publicKey: string;
  readonly privateJwk: JsonWebKey;
}

export interface PushSubscriptionKeys {
  readonly endpoint: string;
  readonly p256dh: string;
  readonly auth: string;
}

export type PushResult = 'sent' | 'gone' | 'failed';

const RECORD_SIZE = 4096;
const SALT_BYTES = 16;
const PUBLIC_KEY_BYTES = 65;
const CEK_BYTES = 16;
const NONCE_BYTES = 12;
const SECRET_BYTES = 32;
const JWT_LIFETIME_SECONDS = 12 * 60 * 60;
const TTL_SECONDS = 24 * 60 * 60;
const LAST_RECORD_DELIMITER = 2;
const HTTP_GONE = [404, 410];
const P256 = { name: 'ECDSA', namedCurve: 'P-256' } as const;
const ECDH = { name: 'ECDH', namedCurve: 'P-256' } as const;

/** Bytes respaldados por un `ArrayBuffer` normal (lo que pide WebCrypto). */
export type Bytes = Uint8Array<ArrayBuffer>;

const encoder = new TextEncoder();

export const base64UrlEncode = (bytes: Bytes): string => {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

export const base64UrlDecode = (text: string): Bytes => {
  const base64 = text.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
};

const concat = (...parts: Bytes[]): Bytes => {
  const out = new Uint8Array(parts.reduce((length, part) => length + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
};

const hkdf = async (salt: Bytes, ikm: Bytes, info: Bytes, length: number): Promise<Bytes> => {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt, info },
    key,
    length * 8,
  );
  return new Uint8Array(bits);
};

/** Llave de contenido y nonce compartidos entre quien envía y el navegador (RFC 8291 §3.4). */
export const deriveContentKeys = async (input: {
  readonly ecdhSecret: Bytes;
  readonly authSecret: Bytes;
  readonly receiverPublic: Bytes;
  readonly senderPublic: Bytes;
  readonly salt: Bytes;
}): Promise<{ cek: Bytes; nonce: Bytes }> => {
  const keyInfo = concat(
    encoder.encode('WebPush: info\0'),
    input.receiverPublic,
    input.senderPublic,
  );
  const ikm = await hkdf(input.authSecret, input.ecdhSecret, keyInfo, SECRET_BYTES);
  return {
    cek: await hkdf(input.salt, ikm, encoder.encode('Content-Encoding: aes128gcm\0'), CEK_BYTES),
    nonce: await hkdf(input.salt, ikm, encoder.encode('Content-Encoding: nonce\0'), NONCE_BYTES),
  };
};

/** Cifra el mensaje para una suscripción del navegador. */
export const encryptPushPayload = async (
  subscription: PushSubscriptionKeys,
  payload: string,
): Promise<Bytes> => {
  const receiverPublic = base64UrlDecode(subscription.p256dh);
  const authSecret = base64UrlDecode(subscription.auth);
  const sender = (await crypto.subtle.generateKey(ECDH, true, ['deriveBits'])) as CryptoKeyPair;
  const senderPublic = new Uint8Array(await crypto.subtle.exportKey('raw', sender.publicKey));
  const receiverKey = await crypto.subtle.importKey('raw', receiverPublic, ECDH, false, []);
  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'ECDH', public: receiverKey },
      sender.privateKey,
      SECRET_BYTES * 8,
    ),
  );
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const { cek, nonce } = await deriveContentKeys({
    ecdhSecret,
    authSecret,
    receiverPublic,
    senderPublic,
    salt,
  });

  const plaintext = concat(encoder.encode(payload), new Uint8Array([LAST_RECORD_DELIMITER]));
  const aesKey = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aesKey, plaintext),
  );

  const header = new Uint8Array(SALT_BYTES + 4 + 1);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(SALT_BYTES, RECORD_SIZE);
  header[SALT_BYTES + 4] = PUBLIC_KEY_BYTES;
  return concat(header, senderPublic, ciphertext);
};

/** Genera el par de llaves VAPID del servidor (una sola vez; se guardan en la base). */
export const generateVapidKeys = async (): Promise<VapidKeys> => {
  const pair = (await crypto.subtle.generateKey(P256, true, ['sign', 'verify'])) as CryptoKeyPair;
  const publicRaw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  return {
    publicKey: base64UrlEncode(publicRaw),
    privateJwk: await crypto.subtle.exportKey('jwk', pair.privateKey),
  };
};

/** Encabezado `Authorization: vapid …` para el servicio de push del navegador. */
export const vapidAuthorization = async (
  endpoint: string,
  keys: VapidKeys,
  subject: string,
  nowSeconds: number,
): Promise<string> => {
  const header = base64UrlEncode(encoder.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = base64UrlEncode(
    encoder.encode(
      JSON.stringify({
        aud: new URL(endpoint).origin,
        exp: nowSeconds + JWT_LIFETIME_SECONDS,
        sub: subject,
      }),
    ),
  );
  const signingKey = await crypto.subtle.importKey('jwk', keys.privateJwk, P256, false, ['sign']);
  const signature = new Uint8Array(
    await crypto.subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      signingKey,
      encoder.encode(`${header}.${claims}`),
    ),
  );
  return `vapid t=${header}.${claims}.${base64UrlEncode(signature)}, k=${keys.publicKey}`;
};

/** Envía un aviso; `gone` significa que el navegador ya no tiene esa suscripción. */
export const sendWebPush = async (
  subscription: PushSubscriptionKeys,
  payload: string,
  keys: VapidKeys,
  subject: string,
  fetcher: typeof fetch = fetch,
): Promise<PushResult> => {
  try {
    const body = await encryptPushPayload(subscription, payload);
    const response = await fetcher(subscription.endpoint, {
      method: 'POST',
      headers: {
        Authorization: await vapidAuthorization(
          subscription.endpoint,
          keys,
          subject,
          Math.floor(Date.now() / 1000),
        ),
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        TTL: String(TTL_SECONDS),
        Urgency: 'normal',
      },
      body,
    });
    if (response.ok) return 'sent';
    return HTTP_GONE.includes(response.status) ? 'gone' : 'failed';
  } catch {
    return 'failed';
  }
};
