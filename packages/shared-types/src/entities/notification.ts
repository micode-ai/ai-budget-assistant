/** One entry of the notification history (`GET /notifications`): a push as it was sent. */
export interface UserNotification {
  id: string;
  /** A `NotificationType`, a client route type such as `wishlist_ready`, or null (system message). */
  type: string | null;
  title: string;
  body: string;
  /** The push's `data`, which drives where a tap goes. */
  data: Record<string, unknown> | null;
  accountId: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface UserNotificationListResponse {
  items: UserNotification[];
  unreadCount: number;
}
