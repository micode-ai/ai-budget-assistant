"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PET_REMINDER_DAYS = exports.PET_REMINDER_KINDS = void 0;
exports.petDaysUntil = petDaysUntil;
exports.duePetReminders = duePetReminders;
exports.PET_REMINDER_KINDS = ['vaccination', 'parasite'];
exports.PET_REMINDER_DAYS = [14, 2];
const DAY_MS = 86_400_000;
function utcDay(d) {
    return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / DAY_MS);
}
function petDaysUntil(date, today) {
    return utcDay(date) - utcDay(today);
}
function duePetReminders(p, today) {
    const dates = {
        vaccination: p.nextVaccinationDate,
        parasite: p.nextParasiteTreatmentDate,
    };
    const out = [];
    for (const kind of exports.PET_REMINDER_KINDS) {
        const d = dates[kind];
        if (!d)
            continue;
        const days = petDaysUntil(d, today);
        if (exports.PET_REMINDER_DAYS.includes(days))
            out.push({ kind, days });
    }
    return out;
}
//# sourceMappingURL=pet-reminder.util.js.map