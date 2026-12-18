"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

export interface ChatFeedbackSummary {
  days: number;
  totals: { up: number; down: number };
  byTool: { tool: string; up: number; down: number }[];
  byReason: { reason: string; count: number }[];
  recent: {
    id: string;
    createdAt: string;
    tools: string[];
    reason: string | null;
    comment: string | null;
    locale: string | null;
  }[];
}

export function useChatFeedback(days: number) {
  return useQuery<ChatFeedbackSummary>({
    queryKey: ["admin", "chat-feedback", days],
    queryFn: () => api.get(`admin/chat-feedback?days=${days}`).json(),
  });
}
