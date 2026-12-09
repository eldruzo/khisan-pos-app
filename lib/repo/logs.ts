import type { LogCategory } from '../types';
import { useLogs, useSession } from '../stores';
import { newId } from '../id';
import { deviceSummary } from '../format';

export function logActivity(category: LogCategory, activity: string, details: string, who?: { id: string; name: string; role: 'master' | 'kasir' }) {
  const s = who ?? (() => {
    const ses = useSession.getState().session;
    return ses ? { id: ses.userId, name: ses.name, role: ses.role } : { id: '-', name: 'Sistem', role: 'master' as const };
  })();
  useLogs.getState().add({
    id: newId('log'), timestamp: new Date().toISOString(), userId: s.id, userName: s.name, role: s.role,
    category, activity, details, device: deviceSummary(),
  });
}

export function actorName(): string {
  return useSession.getState().session?.name ?? 'Sistem';
}
