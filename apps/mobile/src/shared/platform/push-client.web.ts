import type { PushSubscriptionInput } from '@nido/application';
import type { PushClient } from './push-client';

const SERVICE_WORKER_URL = '/sw.js';

const base64UrlToBytes = (text: string): Uint8Array<ArrayBuffer> => {
  const base64 = text.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
};

const bytesToBase64Url = (buffer: ArrayBuffer | null): string => {
  if (!buffer) return '';
  let binary = '';
  for (const byte of new Uint8Array(buffer)) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const registration = () => navigator.serviceWorker.register(SERVICE_WORKER_URL);

/**
 * Web Push en la PWA. En iPhone funciona con la app agregada a la pantalla de inicio (iOS 16.4+).
 */
export const pushClient: PushClient = {
  isSupported: () =>
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window,

  async currentEndpoint() {
    if (!this.isSupported()) return null;
    const subscription = await (await registration()).pushManager.getSubscription();
    return subscription?.endpoint ?? null;
  },

  async subscribe(publicKey): Promise<PushSubscriptionInput> {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted')
      throw new Error('Activa las notificaciones de Nido en Ajustes del iPhone.');
    const subscription = await (await registration()).pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: base64UrlToBytes(publicKey),
    });
    return {
      endpoint: subscription.endpoint,
      p256dh: bytesToBase64Url(subscription.getKey('p256dh')),
      auth: bytesToBase64Url(subscription.getKey('auth')),
    };
  },

  async unsubscribe() {
    const subscription = await (await registration()).pushManager.getSubscription();
    if (!subscription) return null;
    await subscription.unsubscribe();
    return subscription.endpoint;
  },
};
