"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toDateOnly = exports.isP2002 = void 0;
const isP2002 = (e) => e?.code === 'P2002';
exports.isP2002 = isP2002;
const toDateOnly = (d) => new Date(`${d}T00:00:00.000Z`);
exports.toDateOnly = toDateOnly;
//# sourceMappingURL=group-util.js.map