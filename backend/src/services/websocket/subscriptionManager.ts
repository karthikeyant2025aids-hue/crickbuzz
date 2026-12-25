import type { WebSocket } from 'ws';
import type { WsServerEvent } from '@krikbuzz/shared';

export interface ClientConnection {
  id: string;
  ws: WebSocket;
  matchId: string;
  userId?: string;
  isAlive: boolean;
  isReplaying: boolean;
  replayBuffer: WsServerEvent[];
  maxBufferSize: number;
  lastSentSeq: number;
  connectedAt: number;
}

const MAX_CLIENTS_PER_MATCH = 2000;
const MAX_TOTAL_CLIENTS = 5000;

class SubscriptionManager {
  private readonly matchClients = new Map<string, Set<ClientConnection>>();
  private readonly userClients = new Map<string, Set<ClientConnection>>();
  private readonly allClients = new Set<ClientConnection>();

  public canAccept(matchId: string): boolean {
    if (this.allClients.size >= MAX_TOTAL_CLIENTS) return false;
    const set = this.matchClients.get(matchId);
    if (set && set.size >= MAX_CLIENTS_PER_MATCH) return false;
    return true;
  }

  public add(conn: ClientConnection): void {
    this.allClients.add(conn);
    let mSet = this.matchClients.get(conn.matchId);
    if (!mSet) {
      mSet = new Set();
      this.matchClients.set(conn.matchId, mSet);
    }
    mSet.add(conn);

    if (conn.userId) {
      let uSet = this.userClients.get(conn.userId);
      if (!uSet) {
        uSet = new Set();
        this.userClients.set(conn.userId, uSet);
      }
      uSet.add(conn);
    }
  }

  public remove(conn: ClientConnection): void {
    this.allClients.delete(conn);
    const mSet = this.matchClients.get(conn.matchId);
    if (mSet) {
      mSet.delete(conn);
      if (mSet.size === 0) this.matchClients.delete(conn.matchId);
    }
    if (conn.userId) {
      const uSet = this.userClients.get(conn.userId);
      if (uSet) {
        uSet.delete(conn);
        if (uSet.size === 0) this.userClients.delete(conn.userId);
      }
    }
  }

  public getMatchConnections(matchId: string): Set<ClientConnection> {
    return this.matchClients.get(matchId) || new Set();
  }

  public getUserConnections(userId: string): Set<ClientConnection> {
    return this.userClients.get(userId) || new Set();
  }

  public getAllConnections(): Set<ClientConnection> {
    return this.allClients;
  }

  public getMatchViewerCount(matchId: string): number {
    return this.matchClients.get(matchId)?.size ?? 0;
  }

  public getTotalCount(): number {
    return this.allClients.size;
  }
}

export const subscriptionManager = new SubscriptionManager();
