"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AGRO_KEYWORDS = exports.ROAD_KEYWORDS = exports.DEFAULT_FEEDS = void 0;
exports.parseFeedList = parseFeedList;
exports.decodeEntities = decodeEntities;
exports.stripHtml = stripHtml;
exports.parseFeed = parseFeed;
exports.toLatin = toLatin;
exports.normalize = normalize;
exports.matchKeywords = matchKeywords;
exports.guessCategory = guessCategory;
exports.guessRegion = guessRegion;
exports.DEFAULT_FEEDS = [
    { name: 'Kun.uz', url: 'https://kun.uz/news/rss' },
    { name: 'Daryo.uz', url: 'https://daryo.uz/feed/' },
    { name: 'Gazeta.uz', url: 'https://www.gazeta.uz/oz/rss/' },
];
function parseFeedList(raw) {
    if (!raw || !raw.trim())
        return exports.DEFAULT_FEEDS;
    const out = raw.split(',').map((x) => x.trim()).filter(Boolean).map((x) => { const [n, ...u] = x.split('|'); const url = u.join('|').trim(); return { name: n.trim(), url }; }).filter((f) => f.name && /^https?:\/\//i.test(f.url));
    return out.length ? out : exports.DEFAULT_FEEDS;
}
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', laquo: '«', raquo: '»', ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”' };
function decodeEntities(s) {
    return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
        if (e[0] === '#') {
            const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
            return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m;
        }
        return ENT[e.toLowerCase()] ?? m;
    });
}
const cdata = (s) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
function stripHtml(s) {
    return decodeEntities(cdata(s).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}
function tag(block, name) {
    const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'));
    return m ? m[1] : '';
}
function parseFeed(xml) {
    const items = [];
    const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>|<entry[\s>][\s\S]*?<\/entry>/gi) ?? [];
    for (const b of blocks) {
        const title = stripHtml(tag(b, 'title'));
        let link = stripHtml(tag(b, 'link'));
        if (!link) {
            const m = b.match(/<link[^>]*\shref=["']([^"']+)["']/i);
            link = m ? decodeEntities(m[1]) : stripHtml(tag(b, 'guid'));
        }
        const description = stripHtml(tag(b, 'description') || tag(b, 'summary') || tag(b, 'content:encoded') || tag(b, 'content'));
        const d = tag(b, 'pubDate') || tag(b, 'published') || tag(b, 'updated') || tag(b, 'dc:date');
        const t = d ? new Date(stripHtml(d)) : null;
        if (!title || !/^https?:\/\//i.test(link))
            continue;
        items.push({ title, link: link.slice(0, 500), description, publishedAt: t && !isNaN(t.getTime()) ? t : null });
    }
    return items;
}
const CYR = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 's', ч: 'ch', ш: 'sh', щ: 'sh', ъ: "'", ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: "o'", қ: 'q', ғ: "g'", ҳ: 'h' };
function toLatin(s) {
    return s.replace(/[А-Яа-яЁёЎўҚқҒғҲҳ]/g, (ch) => { const l = ch.toLowerCase(); const r = CYR[l] ?? ch; return ch !== l ? r.charAt(0).toUpperCase() + r.slice(1) : r; });
}
function normalize(s) {
    return toLatin(s).toLowerCase().replace(/[ʻʼ’‘`´]/g, "'").replace(/\s+/g, ' ');
}
exports.ROAD_KEYWORDS = ["yo'l*", 'dovon*', 'qamchiq*', 'tirband*', 'yopil*', 'transport*', 'yuk', 'yuklar', 'yuk tashish*', 'haydovchi*', 'metan', 'benzin*', 'dizel*', 'ob-havo*', 'ob havo*', 'qor', 'qorli', "yomg'ir*", 'sel', 'sellar'];
exports.AGRO_KEYWORDS = ["qishloq xo'jaligi*", 'fermer*', 'dehqon*', 'hosil*', 'meva*', 'sabzavot*', 'bozor*', 'narx*', 'eksport*', 'oziq-ovqat*', 'oziq ovqat*', 'ombor*', 'paxta', 'paxtasi', 'paxtachilik*', "g'alla*", 'poliz*'];
const SUFFIX = "(?:lar|larning|larni|lari|ning|ni|ga|da|dan|ka|ki|i|si|ini|ida|imiz|ingiz)?";
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function kwRegex(kw) {
    const stem = kw.endsWith('*');
    const w = esc(stem ? kw.slice(0, -1) : kw).replace(/ /g, '\\s+');
    return new RegExp(`(?<![a-z'])${w}${stem ? "[a-z']*" : SUFFIX}(?![a-z'])`, 'i');
}
const ROAD_RE = exports.ROAD_KEYWORDS.map(kwRegex), AGRO_RE = exports.AGRO_KEYWORDS.map(kwRegex);
const hits = (re, t) => re.filter((r) => r.test(t)).length;
function matchKeywords(title, text = '') {
    const t = normalize(`${title}. ${text}`);
    const road = hits(ROAD_RE, t), agro = hits(AGRO_RE, t);
    return { matched: road + agro > 0, road, agro };
}
const CAT_RE = {
    ROADS: ["yo'l*", 'dovon*', 'qamchiq*', 'tirband*', 'yopil*', 'ob-havo*', 'ob havo*', 'qor', 'qorli', "yomg'ir*", 'sel', 'sellar'].map(kwRegex),
    LOGISTICS: ['transport*', 'yuk', 'yuklar', 'yuk tashish*', 'haydovchi*', 'metan', 'benzin*', 'dizel*', 'ombor*'].map(kwRegex),
    MARKET: ['bozor*', 'narx*', 'eksport*', 'oziq-ovqat*', 'oziq ovqat*'].map(kwRegex),
    AGRO: ["qishloq xo'jaligi*", 'fermer*', 'dehqon*', 'hosil*', 'meva*', 'sabzavot*', 'paxta', 'paxtasi', 'paxtachilik*', "g'alla*", 'poliz*'].map(kwRegex),
};
function guessCategory(title, text = '') {
    const t = normalize(`${title}. ${title}. ${text}`);
    let best = 'AGRO', bs = 0;
    Object.keys(CAT_RE).forEach((c) => { const s = hits(CAT_RE[c], t); if (s > bs) {
        bs = s;
        best = c;
    } });
    return best;
}
const REGION_PATTERNS = [
    ['Toshkent viloyati', /toshkent viloyat/], ['Toshkent', /toshkent/], ['Samarqand', /samarqand/], ["Farg'ona", /farg'ona|qamchiq/], ['Andijon', /andijon/], ['Namangan', /namangan/],
    ['Buxoro', /buxoro/], ['Navoiy', /navoiy/], ['Jizzax', /jizzax/], ['Sirdaryo', /sirdaryo/], ['Qashqadaryo', /qashqadaryo|qarshi/], ['Surxondaryo', /surxondaryo|termiz/],
    ['Xorazm', /xorazm|urganch/], ["Qoraqalpog'iston", /qoraqalpog'iston|nukus/],
];
function guessRegion(title, text = '') {
    for (const src of [normalize(title), normalize(`${title}. ${text}`)])
        for (const [name, re] of REGION_PATTERNS)
            if (re.test(src))
                return name;
    return 'Respublika';
}
//# sourceMappingURL=news-feed.js.map