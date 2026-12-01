"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const fs = require("fs");
const path = require("path");
describe('expense and income writes never accept another account\'s tag or project', () => {
    const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
    const files = ['expenses/expenses.service.ts', 'incomes/incomes.service.ts'];
    it.each(files)('%s: every tag lookup by the client\'s ids is scoped by accountId', (f) => {
        const src = read(f);
        expect(src).not.toMatch(/where: \{ id: \{ in: dto\.tagIds \} \}/);
        expect(src.match(/where: \{ accountId, id: \{ in: dto\.tagIds \} \}/g)?.length).toBe(2);
    });
    it.each(files)('%s: no project is found by a bare id', (f) => {
        expect(read(f)).not.toMatch(/project\.findUnique\(\{\s*where: \{ id: dto\.projectId \}/);
    });
});
//# sourceMappingURL=incomes-foreign-refs.spec.js.map