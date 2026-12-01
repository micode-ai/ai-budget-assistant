import {
  fitButtonLabel,
  isAltButton,
  isGroupButtonId,
  type ChartPickerButton,
} from '../../charts/chart-sender.registry';

/** Telegram has no hard cap on button text, but a long label is cut on screen anyway. */
const ALT_LABEL_MAX = 64;

/**
 * Picker buttons as a Telegram inline keyboard; callback data is
 * `st:<typeIdx>:<periodIdx>` for a type/period, `sg:<groupIdx>:<typeIdx>:<periodIdx>` for a group
 * and `cha:<id>` for an ad-hoc chart's alternative button (`ca:` is the AI chat confirm).
 */
export function toTelegramKeyboard(buttons: ChartPickerButton[][]): {
  inline_keyboard: { text: string; callback_data: string }[][];
} {
  return {
    inline_keyboard: buttons.map((row) =>
      row.map((b) => {
        if (isAltButton(b)) {
          return { text: fitButtonLabel(b.label, ALT_LABEL_MAX), callback_data: `cha:${b.id}` };
        }
        return {
          text: b.label,
          callback_data: isGroupButtonId(b.id) ? `sg:${b.id.slice(1)}` : `st:${b.id}`,
        };
      })
    ),
  };
}
