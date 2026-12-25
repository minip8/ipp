import type { ServerEvent } from '@ipp/contracts';

export interface RoomClient {
  userId: string;
  send(data: string): void;
  close(code?: number, reason?: string): void;
}

export interface Rooms {
  join(padId: string, client: RoomClient): void;
  leave(padId: string, client: RoomClient): void;
  broadcast(padId: string, event: ServerEvent, toUserId?: string): void;
  count(padId: string): number;
  close(padId: string, code: number, reason: string, userId?: string): void;
  closeUser(userId: string, code: number, reason: string): void;
  pads(): string[];
  closeAll(): void;
}

export function createRooms(): Rooms {
  const rooms = new Map<string, Set<RoomClient>>();
  const api: Rooms = {
    join(padId, client) {
      let set = rooms.get(padId);
      if (!set) {
        set = new Set();
        rooms.set(padId, set);
      }
      set.add(client);
    },
    leave(padId, client) {
      const set = rooms.get(padId);
      if (!set) return;
      set.delete(client);
      if (set.size === 0) rooms.delete(padId);
    },
    broadcast(padId, event, toUserId) {
      const set = rooms.get(padId);
      if (!set) return;
      const data = JSON.stringify(event);
      for (const c of set) {
        if (toUserId !== undefined && c.userId !== toUserId) continue;
        try {
          c.send(data);
        } catch {}
      }
    },
    count: (padId) => rooms.get(padId)?.size ?? 0,
    close(padId, code, reason, userId) {
      const set = rooms.get(padId);
      if (!set) return;
      for (const c of [...set]) {
        if (userId !== undefined && c.userId !== userId) continue;
        try {
          c.close(code, reason);
        } catch {}
      }
    },
    closeUser(userId, code, reason) {
      for (const padId of [...rooms.keys()]) api.close(padId, code, reason, userId);
    },
    pads: () => [...rooms.keys()],
    closeAll() {
      for (const set of rooms.values()) for (const c of set) c.close(1001, 'server shutting down');
      rooms.clear();
    },
  };
  return api;
}
