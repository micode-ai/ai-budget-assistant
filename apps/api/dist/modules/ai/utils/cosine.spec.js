"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const cosine_1 = require("./cosine");
describe('cosineSimilarity', () => {
    it('returns 1 for identical vectors', () => {
        expect((0, cosine_1.cosineSimilarity)([1, 0, 0], [1, 0, 0])).toBeCloseTo(1);
    });
    it('returns 0 for orthogonal vectors', () => {
        expect((0, cosine_1.cosineSimilarity)([1, 0], [0, 1])).toBeCloseTo(0);
    });
    it('returns -1 for opposite vectors', () => {
        expect((0, cosine_1.cosineSimilarity)([1, 0], [-1, 0])).toBeCloseTo(-1);
    });
    it('throws on length mismatch', () => {
        expect(() => (0, cosine_1.cosineSimilarity)([1, 0], [1, 0, 0])).toThrow();
    });
    it('returns 0 for zero vector', () => {
        expect((0, cosine_1.cosineSimilarity)([0, 0], [1, 0])).toBe(0);
        expect((0, cosine_1.cosineSimilarity)([1, 0], [0, 0])).toBe(0);
    });
    it('is invariant under scaling', () => {
        const a = [3, 4];
        const b = [6, 8];
        expect((0, cosine_1.cosineSimilarity)(a, b)).toBeCloseTo(1);
    });
});
describe('bestMatch', () => {
    const query = [1, 0, 0];
    it('returns the highest-similarity candidate above threshold', () => {
        const candidates = [
            { id: 'a', vector: [0.9, 0.1, 0] },
            { id: 'b', vector: [0, 1, 0] },
            { id: 'c', vector: [0.99, 0.01, 0] },
        ];
        const result = (0, cosine_1.bestMatch)(query, candidates, 0.5);
        expect(result?.id).toBe('c');
        expect(result?.similarity).toBeGreaterThan(0.99);
    });
    it('returns null when no candidate crosses threshold', () => {
        const candidates = [{ id: 'a', vector: [0, 1] }];
        expect((0, cosine_1.bestMatch)([1, 0], candidates, 0.5)).toBeNull();
    });
    it('returns null for empty candidate list', () => {
        expect((0, cosine_1.bestMatch)(query, [], 0.5)).toBeNull();
    });
    it('returns the candidate at exactly the threshold', () => {
        const candidates = [{ id: 'a', vector: [0.5, Math.sqrt(3) / 2] }];
        const result = (0, cosine_1.bestMatch)([1, 0], candidates, 0.5);
        expect(result?.id).toBe('a');
    });
    it('preserves meta on match', () => {
        const candidates = [{ id: 'a', vector: [1, 0], meta: 'category-name' }];
        const result = (0, cosine_1.bestMatch)([1, 0], candidates, 0.5);
        expect(result?.meta).toBe('category-name');
    });
});
//# sourceMappingURL=cosine.spec.js.map