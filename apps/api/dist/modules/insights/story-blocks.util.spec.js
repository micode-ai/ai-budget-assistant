"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const story_blocks_util_1 = require("./story-blocks.util");
describe('stripNulls', () => {
    it('removes null keys recursively and keeps array items', () => {
        expect((0, story_blocks_util_1.stripNulls)({
            a: null,
            b: 1,
            c: { d: null, e: 'x', metrics: [{ label: 'l', value: 'v', change: null }] },
        })).toEqual({ b: 1, c: { e: 'x', metrics: [{ label: 'l', value: 'v' }] } });
    });
});
describe('STORY_RESPONSE_SCHEMA', () => {
    const check = (node, path) => {
        if (!node || typeof node !== 'object')
            return;
        if (node.properties) {
            expect(node.additionalProperties).toBe(false);
            expect([...node.required].sort()).toEqual(Object.keys(node.properties).sort());
            for (const [k, v] of Object.entries(node.properties))
                check(v, `${path}.${k}`);
        }
        if (node.items)
            check(node.items, `${path}[]`);
    };
    it('satisfies strict-mode rules at every level', () => {
        check(story_blocks_util_1.STORY_RESPONSE_SCHEMA, 'root');
    });
});
//# sourceMappingURL=story-blocks.util.spec.js.map