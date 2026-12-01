import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { createTestPorts, renderWithApp } from '@/test/test-container';
import { SourcesScreen } from './screens/sources-screen';
import { TeachFormatScreen } from './screens/teach-format-screen';

describe('enseñar formato', () => {
  test('toca monto y comercio, aprende y rescata los avisos parecidos', async () => {
    const ports = createTestPorts();
    for (const [id, message] of [
      ['e1', 'Plata. Gastaste $120.00 - CINEPOLIS'],
      ['e2', 'Plata. Gastaste $45.50 - OXXO CENTRO'],
    ] as const) {
      ports.capture.events.push({
        id,
        channel: 'notification',
        source: 'Plata',
        message,
        receivedAt: new Date('2026-12-06T10:00:00'),
        status: 'unrecognized',
        transactionId: null,
      });
    }
    await renderWithApp(<TeachFormatScreen eventId="e1" onDone={jest.fn()} />, ports);
    const amountWord = await screen.findByRole('radio', { name: '$120.00' });
    expect(screen.getByRole('button', { name: 'Aprender este formato' })).toBeDisabled();
    await fireEvent.press(amountWord);
    await fireEvent.press(screen.getByRole('radio', { name: 'Comercio' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'CINEPOLIS' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Aprender este formato' }));
    expect(
      await screen.findByText('Listo: 2 avisos pasaron a tu bandeja.', {}, { timeout: 5_000 }),
    ).toBeTruthy();
    expect(ports.transactions.items.map((item) => [item.merchant, item.amount.cents])).toEqual([
      ['CINEPOLIS', 12_000],
      ['OXXO CENTRO', 4_550],
    ]);
    expect(ports.capture.templates[0]?.source).toBe('Plata');
  });
});

describe('fuentes y atajos', () => {
  test('crea la clave y muestra la URL de cada fuente', async () => {
    const { ports } = await renderWithApp(<SourcesScreen onBack={jest.fn()} />);
    await fireEvent.changeText(screen.getByLabelText('Nombre del dispositivo'), 'iPhone de David');
    await fireEvent.press(screen.getByRole('button', { name: 'Crear clave' }));
    expect(await screen.findByText(`nido_${'a'.repeat(48)}`)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: /Notificaciones de tu banco/ }));
    expect(
      screen.getByText('http://supabase.test/functions/v1/api/ingest/notification'),
    ).toBeTruthy();
    await waitFor(() => expect(ports.ingestTokens.items).toHaveLength(1));
  });

  test('la guía de Apple Pay va plegada por pasos: se abre uno a la vez', async () => {
    await renderWithApp(<SourcesScreen onBack={jest.fn()} />);
    await fireEvent.press(await screen.findByRole('button', { name: /^Apple Pay/ }));
    const step2 = screen.getByRole('button', {
      name: 'Paso 2 · Crear la automatización (no un atajo)',
    });
    expect(screen.queryByText(/Debes ver: Ves «Cuando se use/)).toBeNull();

    await fireEvent.press(step2);
    expect(screen.getByText(/Debes ver: Ves «Cuando se use/)).toBeTruthy();

    await fireEvent.press(
      screen.getByRole('button', { name: 'Campos del JSON (escríbelos tal cual)' }),
    );
    expect(screen.getByText('longitude')).toBeTruthy();
    expect(screen.queryByText(/Debes ver: Ves «Cuando se use/)).toBeNull();

    await fireEvent.press(
      screen.getByRole('button', { name: 'Hazlo con Apple Intelligence (más rápido)' }),
    );
    expect(screen.getByText(/"Bearer TU_CLAVE"/)).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Si te pasa esto…' }));
    expect(
      screen.getByText('Me sale «¿Qué quieres que haga tu atajo?» con un cuadro para escribir.'),
    ).toBeTruthy();
    expect(screen.getByText(/cambia «Texto» por «Transacción»/)).toBeTruthy();
  });

  test('la guía de correo trae el script con la URL de Nido listo para copiar', async () => {
    await renderWithApp(<SourcesScreen onBack={jest.fn()} />);
    await fireEvent.press(await screen.findByRole('button', { name: /^Correo/ }));
    expect(
      screen.queryByRole('button', { name: 'Campos del JSON (escríbelos tal cual)' }),
    ).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Script para Google Apps Script' }));
    expect(
      screen.getByText(
        /const NIDO_URL = 'http:\/\/supabase\.test\/functions\/v1\/api\/ingest\/email'/,
      ),
    ).toBeTruthy();
  });
});
