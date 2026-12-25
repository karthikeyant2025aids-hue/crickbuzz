import type {
  ChatMessageDTO,
  LeaderboardEntryDTO,
  NotificationDTO,
  PredictionBucket,
  PredictionDTO,
  ReactionType,
  UserDTO,
} from '@krikbuzz/shared';
import { api } from './api';

export const predictionService = {
  async submit(matchId: string, payload: { innings: number; over: number; bucket: PredictionBucket }) {
    const { data } = await api.post<{ prediction: PredictionDTO; cycle: number; over: number; innings: number }>(
      `/matches/${matchId}/predictions`,
      payload
    );
    return data;
  },
  async getMatchLeaderboard(matchId: string) {
    const { data } = await api.get<{ matchId: string; leaderboard: LeaderboardEntryDTO[] }>(
      `/matches/${matchId}/leaderboard`
    );
    return data.leaderboard;
  },
  async getGlobalLeaderboard(scope: 'global' | 'daily' = 'global') {
    const { data } = await api.get<{ scope: string; leaderboard: LeaderboardEntryDTO[] }>(
      '/leaderboard',
      { params: { scope } }
    );
    return data.leaderboard;
  },
  async getMine(matchId?: string) {
    const { data } = await api.get<{ predictions: PredictionDTO[] }>('/predictions/me', {
      params: matchId ? { matchId } : undefined,
    });
    return data.predictions;
  },
};

export const chatService = {
  async list(matchId: string, limit = 60) {
    const { data } = await api.get<{ messages: ChatMessageDTO[] }>(`/matches/${matchId}/chat`, {
      params: { limit },
    });
    return data.messages;
  },
  async send(matchId: string, text: string) {
    const { data } = await api.post<{ message: ChatMessageDTO }>(`/matches/${matchId}/chat`, { text });
    return data.message;
  },
  async react(matchId: string, eventId: string, reactionType: ReactionType) {
    const { data } = await api.post<{ eventId: string; counts: Record<string, number> }>(
      `/matches/${matchId}/reactions`,
      { eventId, reactionType }
    );
    return data;
  },
};

export const aiService = {
  async ask(matchId: string, question: string) {
    const { data } = await api.post<{
      answer: string;
      intent: string;
      source: 'deterministic' | 'ai_verified' | 'refused';
      dataTimestamp: string;
    }>(`/matches/${matchId}/ask`, { question });
    return data;
  },
};

export const notificationService = {
  async list() {
    const { data } = await api.get<{ notifications: NotificationDTO[]; unreadCount: number }>(
      '/notifications'
    );
    return data;
  },
  async markRead(id: string) {
    const { data } = await api.patch<{ notification: NotificationDTO }>(`/notifications/${id}/read`);
    return data.notification;
  },
  async markAllRead() {
    await api.patch('/notifications/read-all');
  },
};

export const profileService = {
  async getMe() {
    const { data } = await api.get<{ user: UserDTO; rank: number | null }>('/users/me');
    return data;
  },
  async updateMe(payload: {
    name?: string;
    avatar?: string;
    notificationPreferences?: Partial<UserDTO['notificationPreferences']>;
  }) {
    const { data } = await api.patch<{ user: UserDTO }>('/users/me', payload);
    return data.user;
  },
  async getPerformance() {
    const { data } = await api.get<{
      summary: {
        totalPoints: number;
        rank: number | null;
        totalPredictions: number;
        exactPredictions: number;
        adjacentPredictions: number;
        accuracy: number;
        currentStreak: number;
        bestStreak: number;
        achievements: UserDTO['achievements'];
      };
      pointsByMatch: { matchId: string; points: number; predictions: number; exact: number; adjacent: number }[];
      history: PredictionDTO[];
    }>('/users/me/performance');
    return data;
  },
  async addFavourite(teamId: string) {
    const { data } = await api.post<{ favouriteTeams: string[] }>('/users/me/favourites', { teamId });
    return data.favouriteTeams;
  },
  async removeFavourite(teamId: string) {
    const { data } = await api.delete<{ favouriteTeams: string[] }>(`/users/me/favourites/${teamId}`);
    return data.favouriteTeams;
  },
};

export const adminService = {
  async getOverview() {
    const { data } = await api.get('/admin/overview');
    return data;
  },
  async listChat() {
    const { data } = await api.get<{ messages: ChatMessageDTO[] }>('/admin/chat');
    return data.messages;
  },
  async moderateChat(messageId: string, action: 'approve' | 'remove', reason?: string) {
    const { data } = await api.patch(`/admin/chat/${messageId}`, { action, reason });
    return data.message;
  },
  async muteUser(userId: string, muted: boolean, durationMinutes?: number, reason?: string) {
    const { data } = await api.post(`/admin/users/${userId}/mute`, { muted, durationMinutes, reason });
    return data;
  },
  async syncProvider() {
    const { data } = await api.post('/admin/provider/sync');
    return data.result;
  },
  async toggleMatch(matchId: string) {
    const { data } = await api.patch(`/admin/matches/${matchId}/toggle`);
    return data;
  },
};
