"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CsvGenerator = void 0;
const common_1 = require("@nestjs/common");
const consolidated_labels_1 = require("./consolidated-labels");
let CsvGenerator = class CsvGenerator {
    generate(rows, extras) {
        const BOM = '\uFEFF';
        const consolidated = rows.some((r) => r.account !== undefined || r.note !== undefined) || !!extras;
        const headers = ['Date', 'Type', 'Description', 'Category', 'Tags', 'Project', 'Amount', 'Currency'];
        if (consolidated)
            headers.push('Account', 'Note');
        const lines = [headers.join(',')];
        for (const row of rows) {
            lines.push([
                row.date,
                row.type,
                this.escapeCsv(row.description),
                this.escapeCsv(row.category),
                this.escapeCsv(row.tags),
                this.escapeCsv(row.project),
                row.amount.toFixed(2),
                row.currency,
                ...(consolidated ? [this.escapeCsv(row.account ?? ''), this.escapeCsv(row.note ?? '')] : []),
            ].join(','));
        }
        if (extras) {
            const money = (n) => n.toFixed(2);
            if (extras.accountSubtotals?.length || extras.totals) {
                lines.push('', 'Account,Spent,Income,Net');
            }
            for (const a of extras.accountSubtotals ?? []) {
                lines.push([this.escapeCsv(a.name), money(a.spent), money(a.income), money(a.net)].join(','));
            }
            if (extras.totals) {
                lines.push(['Total', money(extras.totals.spent), money(extras.totals.income), money(extras.totals.net)].join(','));
            }
            if (extras.excludedAccounts?.length) {
                lines.push('');
                for (const n of extras.excludedAccounts)
                    lines.push(`${this.escapeCsv(n)},${this.escapeCsv((0, consolidated_labels_1.consolidatedLabels)(extras.locale).notIncluded)}`);
            }
        }
        return Buffer.from(BOM + lines.join('\r\n'), 'utf-8');
    }
    escapeCsv(value) {
        if (!value)
            return '';
        if (value.includes(',') || value.includes('"') || value.includes('\n')) {
            return `"${value.replace(/"/g, '""')}"`;
        }
        return value;
    }
};
exports.CsvGenerator = CsvGenerator;
exports.CsvGenerator = CsvGenerator = __decorate([
    (0, common_1.Injectable)()
], CsvGenerator);
//# sourceMappingURL=csv-generator.js.map