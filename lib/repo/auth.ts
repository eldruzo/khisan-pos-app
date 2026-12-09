import type { Role, User } from '../types';
import { useSession, useUsers } from '../stores';
import { hashPassword, newSalt, verifyPassword } from '../crypto';
import { newId } from '../id';
import { logActivity } from './logs';

export async function makeUser(input: { username: string; name: string; role: Role; password: string }): Promise<User> {
  const salt = newSalt();
  return {
    id: newId('usr'), username: input.username.trim().toLowerCase(), name: input.name.trim(), role: input.role,
    salt, passwordHash: await hashPassword(input.password, salt), createdAt: new Date().toISOString(),
  };
}

export async function seedUsersIfEmpty() {
  if (useUsers.getState().items.length > 0) return;
  const admin = await makeUser({ username: 'admin', name: 'Administrator', role: 'master', password: 'Khisan#2026' });
  const kasir = await makeUser({ username: 'kasir', name: 'Kasir Khisan', role: 'kasir', password: 'Kasir#2026' });
  if (useUsers.getState().items.length === 0) useUsers.getState().setAll([admin, kasir]);
}

export type LoginResult = { ok: true; role: Role } | { ok: false; error: string };

export async function login(username: string, password: string): Promise<LoginResult> {
  const u = username.trim().toLowerCase();
  if (!u || !password) return { ok: false, error: 'Username dan password wajib diisi.' };
  const user = useUsers.getState().items.find((x) => x.username.toLowerCase() === u);
  if (!user || !(await verifyPassword(password, user.salt, user.passwordHash))) {
    return { ok: false, error: 'Username atau password salah.' };
  }
  const now = new Date().toISOString();
  useSession.getState().setSession({ userId: user.id, username: user.username, name: user.name, role: user.role, loginAt: now });
  useUsers.getState().update(user.id, { lastLoginAt: now });
  logActivity('LOGIN', 'Pengguna masuk ke sistem', `Berhasil login sebagai ${user.role === 'master' ? 'Admin / Master' : 'Kasir'}`, { id: user.id, name: user.name, role: user.role });
  return { ok: true, role: user.role };
}

export function logout() {
  const s = useSession.getState().session;
  if (s) logActivity('LOGOUT', 'Keluar dari sistem', `Pengguna ${s.name} keluar dari sesi`);
  useSession.getState().setSession(null);
}

export function canAccess(role: Role, path: string): boolean {
  if (role === 'master') return true;
  return path.startsWith('/kasir') || path.startsWith('/profil');
}

export function homeFor(role: Role) {
  return role === 'master' ? '/' : '/kasir';
}
