import { type ChartPickerButton } from '../../charts/chart-sender.registry';
export declare function toTelegramKeyboard(buttons: ChartPickerButton[][]): {
    inline_keyboard: {
        text: string;
        callback_data: string;
    }[][];
};
