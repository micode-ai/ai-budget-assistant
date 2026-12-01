"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PARSERS = void 0;
exports.getParserById = getParserById;
exports.detectParser = detectParser;
exports.detectPdfParser = detectPdfParser;
const mbank_parser_1 = require("./mbank.parser");
const pko_parser_1 = require("./pko.parser");
const revolut_parser_1 = require("./revolut.parser");
const ing_parser_1 = require("./ing.parser");
const millennium_parser_1 = require("./millennium.parser");
const pekao_parser_1 = require("./pekao.parser");
const erste_parser_1 = require("./erste.parser");
const alior_parser_1 = require("./alior.parser");
const universal_parser_1 = require("./universal.parser");
const ai_statement_parser_1 = require("./ai-statement.parser");
const monefy_parser_1 = require("./monefy.parser");
const wallet_parser_1 = require("./wallet.parser");
const moneymanager_parser_1 = require("./moneymanager.parser");
const sparkasse_parser_1 = require("./sparkasse.parser");
const volksbank_parser_1 = require("./volksbank.parser");
const dkb_parser_1 = require("./dkb.parser");
const ing_de_parser_1 = require("./ing-de.parser");
const comdirect_parser_1 = require("./comdirect.parser");
const commerzbank_parser_1 = require("./commerzbank.parser");
const n26_parser_1 = require("./n26.parser");
exports.PARSERS = [
    new mbank_parser_1.MBankParser(),
    new pko_parser_1.PkoParser(),
    new revolut_parser_1.RevolutParser(),
    new ing_parser_1.IngParser(),
    new millennium_parser_1.MillenniumParser(),
    new pekao_parser_1.PekaoParser(),
    new erste_parser_1.ErsteParser(),
    new alior_parser_1.AliorParser(),
    new sparkasse_parser_1.SparkasseParser(),
    new volksbank_parser_1.VolksbankParser(),
    new dkb_parser_1.DkbParser(),
    new ing_de_parser_1.IngDeParser(),
    new comdirect_parser_1.ComdirectParser(),
    new commerzbank_parser_1.CommerzbankParser(),
    new n26_parser_1.N26Parser(),
    new monefy_parser_1.MonefyParser(),
    new wallet_parser_1.WalletParser(),
    new moneymanager_parser_1.MoneyManagerParser(),
    new universal_parser_1.UniversalParser(),
    new ai_statement_parser_1.AiStatementParser(),
];
const parserFormat = (p) => p.format ?? 'csv';
function getParserById(id) {
    return exports.PARSERS.find((p) => p.id === id);
}
function detectParser(headers, sampleRows = []) {
    return exports.PARSERS.find((p) => p.id !== 'universal' && parserFormat(p) === 'csv' && p.detect(headers, sampleRows));
}
function detectPdfParser(lines) {
    return exports.PARSERS.find((p) => p.id !== 'ai' && parserFormat(p) === 'pdf' && p.detect(lines, []));
}
//# sourceMappingURL=registry.js.map