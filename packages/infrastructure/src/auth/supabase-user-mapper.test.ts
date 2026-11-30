import type { User } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { toAuthUser } from './supabase-user-mapper';

const baseUser = {
  id: 'uuid-1',
  aud: 'authenticated',
  app_metadata: {},
  created_at: '2026-12-01T00:00:00Z',
} as const;

describe('toAuthUser', () => {
  it('usa el nombre y la foto que manda Google', () => {
    const user: User = {
      ...baseUser,
      email: 'david@example.com',
      user_metadata: { full_name: 'David Casillas', avatar_url: 'https://foto' },
    };
    expect(toAuthUser(user)).toEqual({
      id: 'uuid-1',
      email: 'david@example.com',
      displayName: 'David Casillas',
      avatarUrl: 'https://foto',
    });
  });

  it('cae al correo cuando no hay nombre y omite la foto si no existe', () => {
    const user: User = { ...baseUser, email: 'pareja@example.com', user_metadata: {} };
    expect(toAuthUser(user)).toEqual({
      id: 'uuid-1',
      email: 'pareja@example.com',
      displayName: 'pareja@example.com',
    });
  });
});
