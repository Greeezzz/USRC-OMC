import type { ClientIdentity, RecentRoom, RoomState } from '../types/game';

const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Excludes O, 0, I, 1

export function generateRoomCode(length = 5): string {
  let code = '';
  for (let i = 0; i < length; i++) {
    code += CHARS.charAt(Math.floor(Math.random() * CHARS.length));
  }
  return code;
}

export function generateUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function getHostToken(roomCode: string): string | null {
  return localStorage.getItem(`omc_host_token_${roomCode}`);
}

export function setHostToken(roomCode: string, token: string): void {
  localStorage.setItem(`omc_host_token_${roomCode}`, token);
}

export function getHostState(roomCode: string): RoomState | null {
  const raw = localStorage.getItem(`omc_host_state_${roomCode}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as RoomState;
  } catch {
    return null;
  }
}

export function setHostState(roomCode: string, state: RoomState): void {
  localStorage.setItem(`omc_host_state_${roomCode}`, JSON.stringify(state));
}

export function getClientIdentity(roomCode: string): ClientIdentity | null {
  const raw = localStorage.getItem(`omc_client_${roomCode}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ClientIdentity;
  } catch {
    return null;
  }
}

export function setClientIdentity(roomCode: string, identity: ClientIdentity): void {
  localStorage.setItem(`omc_client_${roomCode}`, JSON.stringify(identity));
}

export function getCachedRoomState(roomCode: string): RoomState | null {
  const raw = localStorage.getItem(`omc_cache_${roomCode}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as RoomState;
  } catch {
    return null;
  }
}

export function setCachedRoomState(roomCode: string, state: RoomState): void {
  localStorage.setItem(`omc_cache_${roomCode}`, JSON.stringify(state));
}

const RECENT_ROOMS_KEY = 'omc_recent_rooms';

export function getRecentRooms(): RecentRoom[] {
  const raw = localStorage.getItem(RECENT_ROOMS_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as RecentRoom[];
    return parsed.sort((a, b) => b.lastVisitedAt - a.lastVisitedAt).slice(0, 5);
  } catch {
    return [];
  }
}

export function saveRecentRoom(room: RecentRoom): void {
  const existing = getRecentRooms().filter((r) => r.roomCode !== room.roomCode);
  const updated = [room, ...existing].slice(0, 5);
  localStorage.setItem(RECENT_ROOMS_KEY, JSON.stringify(updated));
}
