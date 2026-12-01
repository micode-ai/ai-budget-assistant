"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const group_guest_page_1 = require("./helpers/group-guest-page");
const group_guest_page_i18n_1 = require("./helpers/group-guest-page-i18n");
describe('group guest page <html lang>', () => {
    it('emits pt-BR for br so it is never read as Breton', () => {
        expect((0, group_guest_page_1.renderGroupNotFoundPage)((0, group_guest_page_i18n_1.getGroupGuestStrings)('br'))).toContain('<html lang="pt-BR">');
    });
});
//# sourceMappingURL=group-guest-page-lang.spec.js.map