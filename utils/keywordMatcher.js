const config = require('./config');
const { BUYER_KEYWORDS, DONE_KEYWORDS } = config;

/**
 * Counts the number of words in text, ignoring trailing question marks "?" (and trailing "!").
 * E.g. "is it available ?" -> 3 words
 *      "is it available?"  -> 3 words
 *      "is it available"   -> 3 words
 *      "we need to buy two pens" -> 6 words
 */
function countWords(text) {
    if (!text || typeof text !== 'string') return 0;
    const cleaned = text.trim().replace(/[\s?!]+$/, '').trim();
    if (!cleaned) return 0;
    return cleaned.split(/\s+/).filter(Boolean).length;
}

function isBuyerKeyword(text) {
    const maxWords = config.MAX_BUYER_MESSAGE_WORDS || 3;
    if (countWords(text) > maxWords) return null;

    const lower = normalizeText(text);
    if (!lower) return null;

    const matched = BUYER_KEYWORDS.find((kw) => {
        const keyword = normalizeText(kw);
        if (!keyword) return false;

        // Punctuation-only triggers like "?" cannot be matched with word boundaries.
        if (!/[a-z0-9]/i.test(keyword)) {
            return lower.includes(keyword);
        }

        const regex = new RegExp(`(^|[^a-z0-9])${escapeRegex(keyword)}([^a-z0-9]|$)`, 'i');
        if (regex.test(lower)) return true;

        // Also test keyword without trailing question mark if keyword has "?"
        if (keyword.endsWith('?')) {
            const kwWithoutQ = keyword.replace(/\?+$/, '').trim();
            if (kwWithoutQ) {
                const regexWithoutQ = new RegExp(`(^|[^a-z0-9])${escapeRegex(kwWithoutQ)}([^a-z0-9]|$)`, 'i');
                if (regexWithoutQ.test(lower)) return true;
            }
        }

        return false;
    });
    return matched || null;
}

function isDoneKeyword(text) {
    const lower = normalizeText(text);
    if (!lower) return null;
    const matched = DONE_KEYWORDS.find((kw) => {
        const keyword = normalizeText(kw);
        return keyword ? lower.includes(keyword) : false;
    });
    return matched || null;
}

function isTimeKeyword(text) {
    const lower = normalizeText(text);
    if (!lower) return null;

    const timeKeywords = (config.TIME_KEYWORDS && config.TIME_KEYWORDS.length)
        ? config.TIME_KEYWORDS
        : ['time', 'extra time', 'need time', 'more time', 'wait'];

    const matched = timeKeywords.find((kw) => {
        const keyword = normalizeText(kw);
        if (!keyword) return false;

        // Exact match or polite prefix/suffix (e.g. "time", "time please", "pls time")
        const exactRegex = new RegExp(`^(?:(?:pls|please|give|send|thoda)\\s+)?${escapeRegex(keyword)}(?:\\s+(?:pls|please|plz|bro|bhai))?[.!?]*$`, 'i');
        if (exactRegex.test(lower)) return true;

        // Starts with keyword if short (e.g. "time 1 min", "wait 2 min")
        const startRegex = new RegExp(`^${escapeRegex(keyword)}(?:\\s+[0-9a-z]+)?[.!?]*$`, 'i');
        return startRegex.test(lower);
    });
    return matched || null;
}

/**
 * Detects if a message or quoted reply contains "Sell <mess name> <meal type>" as a substring.
 * E.g. "Sell Kadamba Veg Breakfast @35", "Sell Palash Lunch @30", etc.
 */
function isSellMessageSubstring(text) {
    if (!text || typeof text !== 'string') return false;
    const clean = text.trim();
    if (!clean) return false;

    // Pattern 1: "Sell <mess name> <meal type>"
    const sellRegex = /\bsell\s+([a-z0-9\s\-_/]+?)\s+(breakfast|lunch|dinner|snacks|snack|tiffin|bf|bkfst)\b/i;
    if (sellRegex.test(clean)) {
        return true;
    }

    // Pattern 2: Fallback check matching "sell" with configured mess names and meal types
    const lower = clean.toLowerCase();
    if (lower.includes('sell')) {
        const knownMeals = ['breakfast', 'lunch', 'dinner', 'snacks', 'snack', 'tiffin', 'bf'];
        const hasMeal = knownMeals.some((m) => lower.includes(m));
        if (hasMeal) {
            const messList = [
                ...(config.MESS_NAMES || []),
                config.DEFAULT_MESS,
            ].filter(Boolean);

            const hasMess = messList.some((m) => lower.includes(m.toLowerCase().trim()));
            if (hasMess) return true;
        }
    }

    return false;
}

function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeText(value) {
    return typeof value === 'string' ? value.toLowerCase().trim() : '';
}

module.exports = { countWords, isBuyerKeyword, isDoneKeyword, isTimeKeyword, isSellMessageSubstring };
