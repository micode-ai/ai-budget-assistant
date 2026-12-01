"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AiHelpToolsService = void 0;
const common_1 = require("@nestjs/common");
const help_search_util_1 = require("../help/help-search.util");
const helpIndexJson = require("../help/help-index.json");
let AiHelpToolsService = class AiHelpToolsService {
    constructor() {
        this.index = helpIndexJson;
    }
    async executeSearchHelp(data) {
        const query = typeof data.query === 'string' ? data.query.trim() : '';
        const language = typeof data.language === 'string' ? data.language : 'en';
        const matches = (0, help_search_util_1.searchHelp)(this.index, query, language);
        return {
            actionType: 'search_help',
            success: true,
            data: {
                query,
                language,
                matches,
                note: matches.length
                    ? 'Answer only from these excerpts and name the article. Do not invent screens or settings.'
                    : 'No help article matched. Say so plainly and suggest Settings → Help; do not guess.',
            },
        };
    }
};
exports.AiHelpToolsService = AiHelpToolsService;
exports.AiHelpToolsService = AiHelpToolsService = __decorate([
    (0, common_1.Injectable)()
], AiHelpToolsService);
//# sourceMappingURL=ai-help-tools.service.js.map