export declare const PET_REMINDER_KINDS: readonly ["vaccination", "parasite"];
export type PetReminderKind = (typeof PET_REMINDER_KINDS)[number];
export declare const PET_REMINDER_DAYS: readonly [14, 2];
export interface ReminderPet {
    nextVaccinationDate: Date | null;
    nextParasiteTreatmentDate: Date | null;
}
export declare function petDaysUntil(date: Date, today: Date): number;
export declare function duePetReminders(p: ReminderPet, today: Date): {
    kind: PetReminderKind;
    days: number;
}[];
