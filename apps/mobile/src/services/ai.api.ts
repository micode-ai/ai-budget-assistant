import { httpClient } from './http-client';
import type {
  CategorizeSuggestionsResponse,
  CategorizeIncomeSuggestionsResponse,
  ReceiptCheckFinding,
  ReceiptDuplicateCheckResponse,
  ReceiptDuplicateMatch,
  ReceiptImagePart,
} from '@budget/shared-types';

/** The `POST /ai/scan-receipt` response — one shape for one image, a PDF, or 2-4 parts. */
export type ScanReceiptResponse = {
  amount: number;
  discountAmount: number | null;
  depositAmount: number | null;
  currencyCode: string;
  description: string;
  categoryId: string | null;
  categorySuggestion: string | null;
  merchant: string | null;
  date: string | null;
  confidence: number;
  receiptItems: {
    description: string;
    canonicalName?: string;
    quantity?: number;
    unitPrice?: number;
    totalPrice: number;
    /** A discount read against this line, when there was one. */
    lineDiscount?: number;
    categoryId?: string | null;
    categoryName?: string | null;
  }[];
  fuel?: { litres: number; pricePerLitre: number; fuelType: 'petrol' | 'diesel' | 'lpg' | 'other' } | null;
  location: { lat: number; lng: number; name: string } | null;
  priceFindings?: ReceiptCheckFinding[];
  categorySplits: {
    categoryId: string | null;
    categoryName: string;
    amount: number;
    percentage: number;
    itemIndexes: number[];
  }[];
  fingerprint?: string;
  /** Short-lived (24 h) server-signed token (ABA-642); sent once on first create. */
  scanAttestation?: string;
  possibleDuplicate?: ReceiptDuplicateMatch | null;
};

export const aiApi = {
  transcribeAudio(audioBase64: string, language?: string) {
    return httpClient.request<{ text: string; language: string; duration: number }>(
      '/ai/transcribe',
      {
        method: 'POST',
        body: JSON.stringify({ audio: audioBase64, language }),
      },
    );
  },

  parseExpense(text: string) {
    return httpClient.request<{
      amount: number;
      currencyCode: string;
      description: string;
      categoryId?: string;
      categorySuggestion: string;
      confidence: number;
      merchant?: string;
    }>('/ai/parse-expense', {
      method: 'POST',
      body: JSON.stringify({ text }),
    });
  },

  parseIncome(text: string) {
    return httpClient.request<{
      amount: number;
      currencyCode: string;
      description: string;
      categoryId?: string;
      categorySuggestion: string;
      confidence: number;
    }>('/ai/parse-income', {
      method: 'POST',
      body: JSON.stringify({ text }),
    });
  },

  chat(message: string, conversationId?: string, mentions?: { userId: string }[], isShared?: boolean) {
    return httpClient.request<{
      message: string;
      conversationId: string;
      aiResponded: boolean;
      userMessageId: string;
      userMessageCreatedAt: string;
      assistantMessageId?: string;
      assistantCreatedAt?: string;
      pendingAction?: { id: string; actionType: string; data: Record<string, unknown>; displaySummary: string };
      actionResult?: { actionType: string; success: boolean; data?: Record<string, unknown>; errorMessage?: string };
    }>('/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ message, conversationId, mentions, isShared }),
    });
  },

  confirmChatAction(conversationId: string, actionId: string, overrides?: { skipIndexes?: number[]; amountOverrides?: Record<string, number> }) {
    return httpClient.request<{
      message: string;
      conversationId: string;
      assistantMessageId?: string;
      assistantCreatedAt?: string;
      actionResult?: {
        actionType: string;
        success: boolean;
        data?: Record<string, unknown>;
        errorMessage?: string;
      };
    }>('/ai/chat/confirm', {
      method: 'POST',
      body: JSON.stringify({ conversationId, actionId, ...overrides }),
    });
  },

  rejectChatAction(conversationId: string, actionId: string, reason?: string) {
    return httpClient.request<{
      message: string;
      conversationId: string;
      assistantMessageId?: string;
      assistantCreatedAt?: string;
    }>('/ai/chat/reject', {
      method: 'POST',
      body: JSON.stringify({ conversationId, actionId, reason }),
    });
  },

  getChatConversations() {
    // NOTE: this is a hand-maintained duplicate of `ChatConversationSummary`
    // (packages/shared-types/src/dto/ai.ts) rather than an import of it — this
    // file declares every response shape inline, so `isPinned` had to be added
    // here by hand when the API gained it (ABA-514). Worth collapsing onto the
    // shared DTO at some point; flagged, not fixed, since every other method
    // below has the same duplication and fixing one in isolation would just
    // make this file inconsistent with itself.
    return httpClient.request<Array<{
      id: string;
      title: string | null;
      isShared: boolean;
      isOwner: boolean;
      isPinned: boolean;
      createdAt: string;
      updatedAt: string;
    }>>('/ai/chat/conversations');
  },

  searchChatConversations(q: string) {
    return httpClient.request<{
      results: Array<{
        conversationId: string;
        title: string | null;
        isShared: boolean;
        updatedAt: string;
        hits: Array<{ messageId: string; role: string; createdAt: string; snippet: string }>;
      }>;
      encryptionRestricted: boolean;
    }>(`/ai/chat/conversations/search?q=${encodeURIComponent(q)}`);
  },

  getChatConversationMessages(conversationId: string) {
    return httpClient.request<Array<{
      id: string;
      conversationId: string;
      role: string;
      content: string;
      senderUserId: string | null;
      senderName: string | null;
      mentionedUserIds: string[];
      tokensUsed: number | null;
      createdAt: string;
    }>>(`/ai/chat/conversations/${conversationId}/messages`);
  },

  pollChatMessages(conversationId: string, since?: string) {
    const qs = since ? `?since=${encodeURIComponent(since)}` : '';
    return httpClient.request<Array<{
      id: string;
      conversationId: string;
      role: string;
      content: string;
      senderUserId: string | null;
      senderName: string | null;
      mentionedUserIds: string[];
      tokensUsed: number | null;
      createdAt: string;
    }>>(`/ai/chat/conversations/${conversationId}/poll${qs}`);
  },

  setChatConversationShared(conversationId: string, isShared: boolean) {
    return httpClient.request<{ id: string; isShared: boolean }>(
      `/ai/chat/conversations/${conversationId}/shared`,
      { method: 'PATCH', body: JSON.stringify({ isShared }) },
    );
  },

  renameChatConversation(conversationId: string, title: string) {
    return httpClient.request<{ id: string; title: string | null }>(
      `/ai/chat/conversations/${conversationId}/title`,
      { method: 'PATCH', body: JSON.stringify({ title }) },
    );
  },

  // 204, no body — httpClient.request resolves `undefined` for an empty response.
  deleteChatConversation(conversationId: string) {
    return httpClient.request<void>(`/ai/chat/conversations/${conversationId}`, {
      method: 'DELETE',
    });
  },

  // Thumbs on an assistant answer (docs/contracts/chat-answer-feedback.md). Online-only, never a usage-limit hit.
  submitChatFeedback(
    messageId: string,
    body: { rating: 'up' | 'down'; reason?: string; comment?: string; locale?: string },
  ) {
    return httpClient.request<{ messageId: string; rating: string; reason: string | null }>(
      `/ai/chat/messages/${messageId}/feedback`,
      { method: 'PUT', body: JSON.stringify(body) },
    );
  },

  removeChatFeedback(messageId: string) {
    return httpClient.request<void>(`/ai/chat/messages/${messageId}/feedback`, { method: 'DELETE' });
  },

  // Per-user pinned questions (docs/contracts/chat-pinned-questions.md).
  getPinnedQuestions() {
    return httpClient.request<Array<{ id: string; text: string; createdAt: string }>>('/ai/chat/pinned-questions');
  },

  pinQuestion(text: string) {
    return httpClient.request<{ id: string; text: string; createdAt: string }>('/ai/chat/pinned-questions', {
      method: 'POST',
      body: JSON.stringify({ text }),
    });
  },

  unpinQuestion(id: string) {
    return httpClient.request<void>(`/ai/chat/pinned-questions/${id}`, { method: 'DELETE' });
  },

  // PUT, not POST: the body carries the desired end state and the operation
  // is idempotent in both directions (pinning an already-pinned conversation,
  // or unpinning an already-unpinned one, are both no-ops server-side).
  setChatConversationPinned(conversationId: string, pinned: boolean) {
    return httpClient.request<{ id: string; isPinned: boolean }>(
      `/ai/chat/conversations/${conversationId}/pin`,
      { method: 'PUT', body: JSON.stringify({ pinned }) },
    );
  },

  scanReceipt(imageBase64: string, userPrompt?: string, mimeType?: string, password?: string) {
    return httpClient.request<ScanReceiptResponse>('/ai/scan-receipt', {
      method: 'POST',
      body: JSON.stringify({
        imageBase64,
        ...(userPrompt ? { userPrompt } : {}),
        ...(mimeType ? { mimeType } : {}),
        ...(password ? { password } : {}),
        communityBaseline: true,
      }),
    });
  },

  /**
   * Long receipt: 2-4 photos of ONE receipt, top to bottom, read in one scan
   * (charged per part). One photo goes through `scanReceipt` instead.
   */
  scanReceiptParts(images: ReceiptImagePart[], userPrompt?: string) {
    return httpClient.request<ScanReceiptResponse>('/ai/scan-receipt', {
      method: 'POST',
      body: JSON.stringify({
        images,
        ...(userPrompt ? { userPrompt } : {}),
        communityBaseline: true,
      }),
    });
  },

  /** Free pre-scan check (ABA-603): has this exact file been saved before?
   *  Sends only the device-computed fingerprint, never the file. */
  findReceiptDuplicate(fingerprint: string) {
    return httpClient.request<ReceiptDuplicateCheckResponse>(
      `/ai/receipt-duplicate?fingerprint=${encodeURIComponent(fingerprint)}`,
    );
  },

  extractTextFromImage(imageBase64: string) {
    return httpClient.request<{ text: string }>('/ai/extract-text', {
      method: 'POST',
      body: JSON.stringify({ imageBase64 }),
    });
  },

  suggestCategory(description: string) {
    return httpClient.request<{
      categoryId?: string;
      categoryName: string;
      confidence: number;
      source: 'history' | 'ai';
    }>(`/ai/suggest-category?description=${encodeURIComponent(description)}`);
  },

  suggestTags(description: string, merchant?: string) {
    const params = new URLSearchParams({ description });
    if (merchant) params.append('merchant', merchant);
    return httpClient.request<any>(`/ai/suggest-tags?${params.toString()}`);
  },

  suggestProject(data: { description: string; date: string; locationName?: string }) {
    return httpClient.request<any>('/ai/suggest-project', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  createGoal(data: { name: string; targetAmount: number; currencyCode: string; deadline: string }) {
    return httpClient.request<any>('/ai/goals', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getGoals() {
    return httpClient.request<any[]>('/ai/goals');
  },

  getGoal(id: string) {
    return httpClient.request<any>(`/ai/goals/${id}`);
  },

  getGoalProgress(id: string) {
    return httpClient.request<any>(`/ai/goals/${id}/progress`);
  },

  updateGoal(
    id: string,
    data: { name?: string; targetAmount?: number; deadline?: string; currentAmount?: number; status?: string },
  ) {
    return httpClient.request<any>(`/ai/goals/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteGoal(id: string) {
    return httpClient.request<{ success: boolean }>(`/ai/goals/${id}`, { method: 'DELETE' });
  },

  regenerateGoalPlan(id: string) {
    return httpClient.request<any>(`/ai/goals/${id}/regenerate-plan`, { method: 'POST' });
  },

  getGoalContributions(id: string) {
    return httpClient.request<any[]>(`/ai/goals/${id}/contributions`);
  },

  // Forward-geocode a typed query into candidate places for the location picker.
  // Passing the user's position biases + sorts the results by proximity.
  geocodeSearch(q: string, origin?: { lat: number; lng: number }) {
    let url = `/ai/geocode/search?q=${encodeURIComponent(q)}`;
    if (
      origin &&
      Number.isFinite(origin.lat) &&
      Number.isFinite(origin.lng) &&
      !(origin.lat === 0 && origin.lng === 0)
    ) {
      url += `&lat=${origin.lat}&lng=${origin.lng}`;
    }
    return httpClient.request<{ results: { lat: number; lng: number; name: string }[] }>(url);
  },

  /** Read-only suggestions for this account's uncategorized expenses. */
  categorizeUncategorized() {
    return httpClient.request<CategorizeSuggestionsResponse>('/ai/categorize-uncategorized', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  /** Read-only suggestions for this account's uncategorized incomes. */
  categorizeUncategorizedIncome() {
    return httpClient.request<CategorizeIncomeSuggestionsResponse>('/ai/categorize-uncategorized-income', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
};
