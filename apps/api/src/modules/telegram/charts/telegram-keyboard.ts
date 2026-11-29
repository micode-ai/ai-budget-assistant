import { isGroupButtonId, type ChartPickerButton } from '../../charts/chart-sender.registry';

/**
 * Picker buttons as a Telegram inline keyboard; callback data is
 * `st:<typeIdx>:<periodIdx>` for a type/period and `sg:<groupIdx>:<typeIdx>:<periodIdx>` for a group.
 */
export function toTelegramKeyboard(buttons: ChartPickerButton[][]): {
  inline_keyboard: { text: string; callback_data: string }[][];
} {
  return {
    inline_keyboard: buttons.map((row) =>
      row.map((b) => ({
        text: b.label,
        callback_data: isGroupButtonId(b.id) ? `sg:${b.id.slice(1)}` : `st:${b.id}`,
      }))
    ),
  };
}
