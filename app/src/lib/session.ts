import { b64u } from './bytes';
import { deriveKeys, type Person } from './crypto';
import { deleteSecret, readSecret, writeSecret } from './secrets';

/**
 * Alles, was dieses iPhone zum Arbeiten braucht. Liegt in der App im Schlüsselbund (secrets.ts),
 * in der Web-App in IndexedDB (secrets.web.ts), jeweils nur auf diesem Gerät.
 */
export interface Session {
  server: string;
  person: Person;
  partner: Person;
  deviceKey: string;
  contentKey: Uint8Array;
}

interface Stored {
  v: 1;
  server: string;
  person: Person;
  deviceKey: string;
  secret: string; // gemeinsames Geheimnis S, base64url
}

const KEY = 'ldb.session';

function toSession(s: Stored): Session {
  return {
    server: s.server,
    person: s.person,
    partner: s.person === 'a' ? 'b' : 'a',
    deviceKey: s.deviceKey,
    contentKey: deriveKeys(b64u.decode(s.secret)).contentKey,
  };
}

export async function loadSession(): Promise<Session | null> {
  const raw = await readSecret(KEY);
  if (!raw) return null;
  try {
    return toSession(JSON.parse(raw) as Stored);
  } catch {
    return null;
  }
}

export async function saveSession(s: { server: string; person: Person; deviceKey: string; secret: Uint8Array }): Promise<Session> {
  const stored: Stored = { v: 1, server: s.server, person: s.person, deviceKey: s.deviceKey, secret: b64u.encode(s.secret) };
  await writeSecret(KEY, JSON.stringify(stored));
  return toSession(stored);
}

export async function clearSession(): Promise<void> {
  await deleteSecret(KEY);
}
