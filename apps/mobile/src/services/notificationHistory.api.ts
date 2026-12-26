import { httpClient } from './http-client';
import type { UserNotificationListResponse } from '@budget/shared-types';

export const notificationHistoryApi = {
  listNotifications() {
    return httpClient.request<UserNotificationListResponse>('/notifications');
  },

  markNotificationRead(id: string) {
    return httpClient.request<{ success: boolean }>(`/notifications/${id}/read`, { method: 'POST' });
  },

  markAllNotificationsRead() {
    return httpClient.request<{ success: boolean }>('/notifications/read-all', { method: 'POST' });
  },
};
