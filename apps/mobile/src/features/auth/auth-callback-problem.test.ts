import { authCallbackProblem } from './auth-callback-problem';

describe('error al volver de Google', () => {
  test('sin error no hay nada que mostrar', () => {
    expect(authCallbackProblem({ code: 'abc' })).toBeNull();
  });

  test('si la persona canceló, se lo dice sin alarmar', () => {
    expect(authCallbackProblem({ error: 'access_denied' })?.message).toMatch(/Cancelaste/);
  });

  test('reconoce el proveedor desactivado aunque solo venga en la descripción', () => {
    const problem = authCallbackProblem({
      error: 'invalid_request',
      error_description: 'Unsupported provider: provider is not enabled',
    });
    expect(problem?.message).toMatch(/no está activado/);
    expect(problem?.code).toBe('invalid_request');
  });

  test('un código desconocido da un mensaje genérico con el código para reportarlo', () => {
    expect(
      authCallbackProblem({ error: 'server_error', error_code: 'unexpected_failure' }),
    ).toEqual({
      message: 'Google no pudo completar el inicio de sesión. Intenta de nuevo.',
      code: 'unexpected_failure',
    });
  });
});
