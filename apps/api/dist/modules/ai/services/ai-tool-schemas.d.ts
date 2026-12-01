import OpenAI from 'openai';
export declare const AI_TOOL_DEFINITIONS: OpenAI.Chat.Completions.ChatCompletionTool[];
export declare const AI_WRITE_ACTION_TYPES: readonly ["create_expense", "create_income", "create_budget", "create_category", "record_debt_repayment", "create_debt", "update_goal_balance", "undo_last_action"];
