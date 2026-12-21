# Contract: AI chat answer feedback

Per-user thumbs on an assistant chat message. Online-only, never counted against the AI usage limit.

## PUT /ai/chat/messages/:messageId/feedback
**Auth**: `JwtAuthGuard` + `AccountContextGuard` (class level), `ViewerBlockGuard` not applied (a viewer may rate; no account data is mutated).
**Body**
```json
{ "rating": "down", "reason": "wrong_numbers", "comment": "optional, max 280" }
```
- `rating`: `up | down`. `reason`: `wrong_numbers | misunderstood | wrong_action | other`, only meaningful with `down` (ignored for `up`). `comment`: optional, only kept with `down`.
- `locale`: optional app locale code (max 10), stored for grouping.
**Rules**
- The message must be `role = assistant` in a conversation of `req.accountId` that the caller can read (`userId = me OR isShared`); else 404.
- Account at `encryptionTier >= 2` → 403 `CHAT_FEEDBACK_UNAVAILABLE`.
- Upsert on `(messageId, userId)`; idempotent. `toolNames` is snapshotted from `ChatMessage.toolName`.
**Response** `{ "messageId": "uuid", "rating": "down", "reason": "wrong_numbers" }`

## DELETE /ai/chat/messages/:messageId/feedback
Removes the caller's vote. 204, also when there was none.

## GET /admin/chat-feedback?days=30  (AdminGuard)
```json
{ "days": 30, "totals": { "up": 0, "down": 0 },
  "byTool": [{ "tool": "get_expenses", "down": 3, "up": 9 }],
  "byReason": [{ "reason": "wrong_numbers", "count": 3 }],
  "recent": [{ "id": "", "createdAt": "", "tools": ["get_expenses"], "reason": "wrong_numbers", "comment": null, "locale": "en" }] }
```
Down-votes only in `recent` (latest 50). No message text, no user identity.

## Data
`chat_message_feedback(id, message_id, conversation_id, user_id, account_id, rating, reason, comment, tool_names[], locale, created_at, updated_at)`, unique `(message_id, user_id)`. `message_id` FK cascades with the message. `chat_messages.tool_name` nullable.
