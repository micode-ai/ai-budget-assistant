"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.tokenize = tokenize;
exports.searchHelp = searchHelp;
const PREFIX_LEN = 5;
const MIN_TOKEN_LEN = 3;
const MAX_EXCERPT = 700;
function fold(s) {
    return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l');
}
function tokenize(s) {
    return fold(s)
        .split(/[^\p{L}\p{N}]+/u)
        .filter((t) => t.length >= MIN_TOKEN_LEN);
}
function wordsMatch(queryToken, word) {
    const n = Math.min(PREFIX_LEN, queryToken.length, word.length);
    if (n < MIN_TOKEN_LEN)
        return false;
    return queryToken.slice(0, n) === word.slice(0, n);
}
function countHits(queryToken, words) {
    let hits = 0;
    for (const w of words)
        if (wordsMatch(queryToken, w))
            hits++;
    return hits;
}
function excerptOf(text) {
    if (text.length <= MAX_EXCERPT)
        return text;
    const cut = text.slice(0, MAX_EXCERPT);
    const lastSpace = cut.lastIndexOf(' ');
    return `${cut.slice(0, lastSpace > 400 ? lastSpace : MAX_EXCERPT)}…`;
}
function searchOne(sections, tokens, limit) {
    const scored = [];
    for (const section of sections) {
        const titleWords = tokenize(section.title);
        let best = null;
        for (const chunk of section.chunks) {
            const headingWords = tokenize(chunk.heading);
            const bodyWords = tokenize(chunk.text);
            let score = 0;
            for (const t of tokens) {
                if (countHits(t, titleWords) > 0)
                    score += 3;
                if (countHits(t, headingWords) > 0)
                    score += 2;
                score += Math.min(3, countHits(t, bodyWords));
            }
            if (score > 0 && (!best || score > best.score))
                best = { score, chunk };
        }
        if (best)
            scored.push({ score: best.score, section, chunk: best.chunk });
    }
    scored.sort((a, b) => b.score - a.score || a.section.id.localeCompare(b.section.id));
    return scored.slice(0, limit).map(({ section, chunk }) => ({
        sectionId: section.id,
        sectionTitle: section.title,
        heading: chunk.heading,
        excerpt: excerptOf(chunk.text),
        deepLink: `/help/${section.id}`,
    }));
}
function searchHelp(index, query, lang, limit = 3) {
    try {
        const tokens = tokenize(query ?? '');
        if (tokens.length === 0)
            return [];
        const primary = lang && index[lang] ? lang : 'en';
        const found = searchOne(index[primary] ?? [], tokens, limit);
        if (found.length > 0 || primary === 'en')
            return found;
        return searchOne(index.en ?? [], tokens, limit);
    }
    catch {
        return [];
    }
}
//# sourceMappingURL=help-search.util.js.map