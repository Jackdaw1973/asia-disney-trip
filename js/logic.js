// Pure logic: dates, time zones, money, budget totals, consistency checks, storage, migration, export and import.
// Plain script, shares globals with data.js, render.js and actions.js (same pattern as the DVC tracker).
let appData = null;
let storageOk = true;
let loadNotice = '';

// ---------- dates (calendar dates are 'YYYY-MM-DD' strings, handled in UTC so the viewer's time zone never shifts them) ----------
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function isDate(s) {
    if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    const d = new Date(s + 'T00:00:00Z');
    return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
function isTime(s) { return typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s); }
function addDays(s, n) { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function diffDays(a, b) { return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000); }
function fmtDate(s, withYear) {
    if (!isDate(s)) return s || '';
    const d = new Date(s + 'T00:00:00Z');
    return WEEKDAYS[d.getUTCDay()] + ' ' + d.getUTCDate() + ' ' + MONTHS[d.getUTCMonth()] + (withYear === false ? '' : ' ' + d.getUTCFullYear());
}

// ---------- time zones ----------
function validTz(tz) {
    try { new Intl.DateTimeFormat('en-GB', { timeZone: tz }); return typeof tz === 'string' && tz.length > 0; } catch (e) { return false; }
}
function tzOffsetMs(utcMs, tz) {
    const t = Math.floor(utcMs / 1000) * 1000;
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(t));
    const g = {};
    parts.forEach(p => { g[p.type] = parseInt(p.value, 10); });
    return Date.UTC(g.year, g.month - 1, g.day, g.hour, g.minute, g.second) - t;
}
// Local wall-clock date and time in an IANA zone -> UTC milliseconds. Returns NaN for bad input.
function zonedToUtc(date, time, tz) {
    if (!isDate(date) || !isTime(time) || !validTz(tz)) return NaN;
    const [y, mo, d] = date.split('-').map(Number);
    const [h, mi] = time.split(':').map(Number);
    const guess = Date.UTC(y, mo - 1, d, h, mi);
    let t = guess - tzOffsetMs(guess, tz);
    const off2 = tzOffsetMs(t, tz);
    if (guess - off2 !== t) t = guess - off2;
    return t;
}
function fmtInZone(ms, tz) {
    if (isNaN(ms)) return '';
    const p = new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'short' }).format(new Date(ms));
    return p.replace(',', '');
}
function flightUtc(leg, which) {
    return which === 'arr' ? zonedToUtc(leg.arrDate, leg.arrTime, leg.arrTz) : zonedToUtc(leg.depDate, leg.depTime, leg.depTz);
}
function departureMs(d) { return d.flights.length ? flightUtc(d.flights[0], 'dep') : NaN; }
function countdownParts(targetMs, nowMs) {
    const diff = targetMs - nowMs;
    if (isNaN(diff)) return null;
    const a = Math.abs(diff);
    return { past: diff <= 0, d: Math.floor(a / 86400000), h: Math.floor((a % 86400000) / 3600000), m: Math.floor((a % 3600000) / 60000), s: Math.floor((a % 60000) / 1000) };
}

// ---------- money ----------
function isNum(v) { return typeof v === 'number' && isFinite(v); }
function toGBP(m, fx) {
    if (!m || !isNum(m.amt)) return null;
    const r = fx.rates[m.cur];
    return isNum(r) && r > 0 ? m.amt / r : null;
}
function fmtGBP(n) { return (n < 0 ? '-' : '') + '\u00a3' + Math.abs(Math.round(n)).toLocaleString('en-GB'); }
function fmtLocal(m) {
    if (!m || !isNum(m.amt)) return 'no price';
    return (m.cur === 'GBP' ? '\u00a3' : m.cur + '\u00a0') + Math.round(m.amt).toLocaleString('en-GB');
}
function fmtRange(lo, hi, f) { f = f || fmtGBP; return Math.round(lo) === Math.round(hi) ? f(lo) : f(lo) + ' to ' + f(hi); }
function fmtLocalRange(a, b) {
    if (!a || !isNum(a.amt)) return 'no price';
    if (!b || !isNum(b.amt) || (a.cur === b.cur && a.amt === b.amt)) return fmtLocal(a);
    return fmtLocal(a) + ' to ' + fmtLocal(b);
}
function byId(arr, id) { return (arr || []).find(x => x.id === id) || null; }
function partySize(d) { return Math.max(1, d.travellers.length); }

// ---------- route ----------
function stayDates(d) {
    let cur = d.flights.length ? d.flights[0].arrDate : '';
    return d.stays.map(s => {
        const checkIn = cur;
        // A stop with shipNights (Singapore: the cruise) is occupied for its hotel nights plus the nights on the ship.
        const checkOut = isDate(checkIn) ? addDays(checkIn, Math.max(0, Math.floor(Number(s.nights) || 0)) + Math.max(0, Math.floor(Number(s.shipNights) || 0))) : '';
        cur = checkOut;
        return { stay: s, checkIn: checkIn, checkOut: checkOut };
    });
}
function tripStart(d) { return d.flights.length ? d.flights[0].depDate : ''; }
function tripEnd(d) { const sd = stayDates(d); return sd.length ? sd[sd.length - 1].checkOut : ''; }
function totalHotelNights(d) { return d.stays.reduce((a, s) => a + Math.max(0, Math.floor(Number(s.nights) || 0)), 0); }
function totalShipNights(d) { return d.stays.reduce((a, s) => a + Math.max(0, Math.floor(Number(s.shipNights) || 0)), 0); }
function shiftTrip(d, delta) {
    if (!delta) return;
    const mv = s => (isDate(s) ? addDays(s, delta) : s);
    d.flights.forEach(f => { f.depDate = mv(f.depDate); f.arrDate = mv(f.arrDate); });
    d.itinerary.forEach(e => { e.date = mv(e.date); });
    d.tickets.forEach(t => { t.date = mv(t.date); });
    if (d.cruise && typeof d.cruise === 'object') d.cruise.sailDate = mv(d.cruise.sailDate);
}

// ---------- budget ----------
// A line is one costed item for the whole party, in GBP rounded to whole pounds, with the local currency amounts kept for display.
function mkLine(d, cat, label, lowM, highM, itemId, priced) {
    const lo = toGBP(lowM, d.fx), hi = toGBP(highM, d.fx);
    return {
        cat: cat, label: label, itemId: itemId || null, priced: !!priced && lo !== null,
        lowM: lowM, highM: highM,
        low: lo === null ? 0 : Math.round(lo), high: hi === null ? (lo === null ? 0 : Math.round(lo)) : Math.round(hi)
    };
}
// Cruise cost for the whole party in the cruise currency (USD). Low = fare plus gratuities. High = fare x multiplier plus gratuities, an illustrative planning allowance, not a price.
// The fare is per stateroom (two adults sharing), so a stateroom is counted for every two travellers. Gratuities are per guest per night.
function cruiseCost(d, o) {
    const c = d.cruise;
    if (!c || !o || !isNum(o.fare)) return null;
    const n = partySize(d), cabins = Math.max(1, Math.ceil(n / 2)), nights = Math.max(0, Math.floor(Number(c.nights) || 0));
    const grat = (Number(c.gratuityPerNight) || 0) * n * nights;
    const mult = isNum(c.highMultiplier) && c.highMultiplier >= 1 ? c.highMultiplier : 1.5;
    return { low: o.fare * cabins + grat, high: o.fare * cabins * mult + grat, cur: c.cur || 'USD', gratuities: grat, cabins: cabins, nights: nights };
}
function optionPrice(o) { return isNum(o && o.low) ? { low: o.low, high: isNum(o.high) ? o.high : o.low } : null; }
// mode: 'budget' | 'mid' | 'premium' (use the package definition) or 'plan' (use the choices made in the planner)
function buildLines(d, mode) {
    const n = partySize(d), rooms = Math.max(1, Number(d.trip.rooms) || 1);
    const pkg = d.packages[mode] || null;
    const lines = [];
    d.flights.forEach(f => {
        if (f.bundledWith) return;
        const oid = pkg ? pkg.flights[f.id] : f.optionId;
        const o = byId(d.flightOptions, oid);
        const standIn = d.flights.some(x => x.bundledWith === f.id);
        const label = f.from + ' to ' + f.to + (o ? ', ' + o.cabin : '') + (standIn ? ' (stand-in return fare, not a quote)' : '');
        const p = optionPrice(o);
        lines.push(mkLine(d, 'flights', label, { amt: p ? p.low * n : null, cur: 'GBP' }, { amt: p ? p.high * n : null, cur: 'GBP' }, f.id, !!p));
    });
    d.stays.forEach(s => {
        const nights = Math.max(0, Math.floor(Number(s.nights) || 0));
        const oid = pkg ? pkg.hotels[s.id] : s.hotelOptionId;
        const o = byId(d.hotels, oid);
        const lo = o && o.low && isNum(o.low.amt) ? { amt: o.low.amt * nights * rooms, cur: o.low.cur } : { amt: null, cur: 'GBP' };
        const hi = o && o.high && isNum(o.high.amt) ? { amt: o.high.amt * nights * rooms, cur: o.high.cur } : lo;
        lines.push(mkLine(d, 'hotels', s.city + ', ' + nights + ' nights' + (o ? ', ' + o.name : ''), lo, hi, s.id, !!o && isNum(lo.amt)));
    });
    if (d.cruise) {
        const co = byId(d.cruiseOptions, pkg ? pkg.cruise : d.cruise.optionId);
        if (co) {
            const cc = cruiseCost(d, co);
            lines.push(mkLine(d, 'cruise', d.cruise.ship + ', ' + d.cruise.nights + ' nights, ' + co.cabin + ', two adults sharing, with gratuities (reference fare, not a 2028 price)', { amt: cc ? cc.low : null, cur: d.cruise.cur || 'USD' }, { amt: cc ? cc.high : null, cur: d.cruise.cur || 'USD' }, d.cruise.id, !!cc));
        }
    }
    d.tickets.forEach(t => {
        const o = byId(d.ticketOptions, t.optionId);
        const q = Math.max(0, Math.floor(Number(t.qty) || 0));
        const lo = o && o.low && isNum(o.low.amt) ? { amt: o.low.amt * q, cur: o.low.cur } : { amt: null, cur: 'GBP' };
        const hi = o && o.high && isNum(o.high.amt) ? { amt: o.high.amt * q, cur: o.high.cur } : lo;
        lines.push(mkLine(d, 'tickets', t.park + (o ? ' ' + o.kind : '') + ', ' + q + ' tickets', lo, hi, t.id, !!o && isNum(lo.amt)));
    });
    d.stays.forEach(s => {
        const nights = Math.max(0, Math.floor(Number(s.nights) || 0));
        const tier = pkg ? pkg.foodTier : s.foodTier;
        if (pkg || s.transportOn !== false) lines.push(mkLine(d, 'transport', s.city + ' local transport, ' + nights + ' days', { amt: (Number(s.transport) || 0) * nights * n, cur: s.cur }, { amt: (Number(s.transport) || 0) * nights * n, cur: s.cur }, s.id, true));
        if (tier && tier !== 'none') {
            const fr = (s.food && s.food[tier]) || [0, 0];
            lines.push(mkLine(d, 'food', s.city + ' food (' + tier + '), ' + nights + ' days', { amt: (Number(fr[0]) || 0) * nights * n, cur: s.cur }, { amt: (Number(fr[1]) || 0) * nights * n, cur: s.cur }, s.id, true));
        }
    });
    if (mode === 'plan') {
        (d.extras || []).forEach(x => {
            if (x.enabled && isNum(x.amount)) lines.push(mkLine(d, 'extras', x.label, { amt: x.amount, cur: 'GBP' }, { amt: x.amount, cur: 'GBP' }, x.id, true));
        });
    }
    return lines;
}
const CATEGORIES = [['flights', 'Flights'], ['hotels', 'Hotels'], ['cruise', 'Disney cruise'], ['tickets', 'Park tickets'], ['transport', 'Local transport'], ['food', 'Food'], ['extras', 'Extras (your own estimates)']];
// One-click preset: copies the package's choices into the plan. Extras, booking status and entered costs are left alone.
function applyPreset(d, tier) {
    const pkg = d.packages[tier];
    if (!pkg) return;
    d.flights.forEach(f => {
        if (f.bundledWith) return;
        const id = pkg.flights[f.id];
        if (id !== undefined && id !== null) f.optionId = id;
    });
    d.stays.forEach(s => {
        const id = pkg.hotels[s.id];
        if (id !== undefined && id !== null) s.hotelOptionId = id;
        s.foodTier = pkg.foodTier;
        s.transportOn = true;
    });
    d.tickets.forEach(t => {
        const pick = d.ticketOptions.find(o => o.park === t.park && o.kind === (TICKET_KIND[t.park] || '1-day'));
        if (pick) t.optionId = pick.id;
    });
    if (d.cruise && pkg.cruise) d.cruise.optionId = pkg.cruise;
}
function computeTotals(d, mode) {
    const lines = buildLines(d, mode);
    const cats = {};
    CATEGORIES.forEach(c => { cats[c[0]] = { low: 0, high: 0 }; });
    lines.forEach(l => { cats[l.cat].low += l.low; cats[l.cat].high += l.high; });
    const sub = { low: 0, high: 0 };
    CATEGORIES.forEach(c => { sub.low += cats[c[0]].low; sub.high += cats[c[0]].high; });
    const pct = Number(d.trip.contingencyPct) || 0;
    const cont = { low: Math.round(sub.low * pct / 100), high: Math.round(sub.high * pct / 100) };
    return { lines: lines, cats: cats, subtotal: sub, contingency: cont, total: { low: sub.low + cont.low, high: sub.high + cont.high }, unpriced: lines.filter(l => !l.priced) };
}
// Estimated versus actual for the planner's own choices. Actual counts only items with status "booked" and a cost entered.
function computeActuals(d) {
    const plan = computeTotals(d, 'plan');
    const mid = id => { const l = plan.lines.find(x => x.itemId === id && (x.cat === 'flights' || x.cat === 'hotels' || x.cat === 'cruise' || x.cat === 'tickets' || x.cat === 'extras')); return l ? (l.low + l.high) / 2 : 0; };
    const items = { flights: d.flights, hotels: d.stays, cruise: d.cruise ? [d.cruise] : [], tickets: d.tickets, extras: d.extras || [] };
    const out = { cats: {} };
    Object.keys(items).forEach(cat => {
        const r = { est: 0, actual: 0, forecast: 0, booked: 0, count: items[cat].length };
        items[cat].forEach(it => {
            const e = mid(it.id);
            const booked = it.booking === 'booked' && isNum(it.actual);
            r.est += e;
            if (booked) { r.actual += it.actual; r.forecast += it.actual; r.booked++; } else { r.forecast += e; }
        });
        out.cats[cat] = r;
    });
    [['transport', 'transportActual'], ['food', 'foodActual']].forEach(p => {
        const e = (plan.cats[p[0]].low + plan.cats[p[0]].high) / 2;
        const a = d.trip[p[1]];
        out.cats[p[0]] = { est: e, actual: isNum(a) ? a : 0, forecast: isNum(a) ? a : e, booked: isNum(a) ? 1 : 0, count: 1 };
    });
    const sub = { est: 0, actual: 0, forecast: 0 };
    Object.keys(out.cats).forEach(k => { sub.est += out.cats[k].est; sub.actual += out.cats[k].actual; sub.forecast += out.cats[k].forecast; });
    const pct = Number(d.trip.contingencyPct) || 0;
    const ca = d.trip.contingencyActual;
    const cont = { est: (plan.contingency.low + plan.contingency.high) / 2, actual: isNum(ca) ? ca : 0, forecast: isNum(ca) ? ca : Math.round(sub.forecast * pct / 100) };
    out.subtotal = sub;
    out.contingency = cont;
    out.total = { est: sub.est + cont.est, actual: sub.actual + cont.actual, forecast: sub.forecast + cont.forecast };
    out.plan = plan;
    return out;
}

// ---------- consistency checks ----------
function consistencyIssues(d) {
    const out = [];
    const sd = stayDates(d);
    const start = tripStart(d), end = tripEnd(d);
    if (!isDate(start)) out.push('The first flight has no valid departure date.');
    if (d.flights.length === d.stays.length + 1) {
        d.flights.forEach((f, i) => {
            if (i >= 1 && i < d.stays.length && f.depDate !== sd[i - 1].checkOut) out.push('Flight ' + (i + 1) + ' (' + f.from + ' to ' + f.to + ') leaves on ' + fmtDate(f.depDate) + ' but the stay in ' + d.stays[i - 1].city + ' ends on ' + fmtDate(sd[i - 1].checkOut) + '.');
            if (i === d.stays.length && f.depDate !== end) out.push('The return flight leaves on ' + fmtDate(f.depDate) + ' but the last hotel stay ends on ' + fmtDate(end) + '.');
            if (i >= 1 && i < d.stays.length && f.arrDate !== sd[i].checkIn) out.push('Flight ' + (i + 1) + ' arrives on ' + fmtDate(f.arrDate) + ' but the stay in ' + d.stays[i].city + ' starts on ' + fmtDate(sd[i].checkIn) + '.');
        });
    } else {
        out.push('There are ' + d.flights.length + ' flights for ' + d.stays.length + ' stops. A return trip normally has one more flight than stops, so flight and hotel dates were not compared.');
    }
    d.flights.forEach((f, i) => {
        const a = flightUtc(f, 'dep'), b = flightUtc(f, 'arr');
        if (isNaN(a) || isNaN(b)) out.push('Flight ' + (i + 1) + ' has a missing or invalid date, time or time zone.');
        else if (b <= a) out.push('Flight ' + (i + 1) + ' arrives before it leaves (compared in UTC).');
    });
    if (isDate(start) && isDate(end)) {
        d.itinerary.forEach(e => {
            if (isDate(e.date) && (e.date < start || e.date > end)) out.push('Itinerary entry "' + e.title + '" (' + fmtDate(e.date) + ') is outside the trip dates.');
        });
        const days = diffDays(start, end) + 1;
        if (days !== d.itinerary.length) out.push('The trip covers ' + days + ' calendar days but the itinerary has ' + d.itinerary.length + ' entries.');
    }
    const cruiseStay = sd.find(x => Math.floor(Number(x.stay.shipNights) || 0) > 0);
    if (d.cruise && d.cruise.optionId) {
        if (!isDate(d.cruise.sailDate)) out.push('The cruise has no valid sailing date.');
        else if (!cruiseStay) out.push('A cruise is chosen but no stop has nights on the ship.');
        else if (isDate(cruiseStay.checkIn) && (d.cruise.sailDate < cruiseStay.checkIn || addDays(d.cruise.sailDate, Math.floor(Number(d.cruise.nights) || 0)) > cruiseStay.checkOut)) out.push('The cruise sails on ' + fmtDate(d.cruise.sailDate) + ' for ' + d.cruise.nights + ' nights but the ' + cruiseStay.stay.city + ' stay runs ' + fmtDate(cruiseStay.checkIn) + ' to ' + fmtDate(cruiseStay.checkOut) + '.');
        if (cruiseStay && Math.floor(Number(cruiseStay.stay.shipNights) || 0) !== Math.floor(Number(d.cruise.nights) || 0)) out.push('The ' + cruiseStay.stay.city + ' stop has ' + cruiseStay.stay.shipNights + ' nights on the ship but the cruise is ' + d.cruise.nights + ' nights.');
    }
    d.stays.forEach(s => {
        const o = byId(d.hotels, s.hotelOptionId);
        if (!o) out.push('No hotel option chosen for ' + s.city + '.');
        else if (!isNum(o.low.amt)) out.push('The hotel option for ' + s.city + ' has no price.');
    });
    d.flights.forEach((f, i) => { if (!f.bundledWith && !byId(d.flightOptions, f.optionId)) out.push('No fare option chosen for flight ' + (i + 1) + '.'); });
    return out;
}

// ---------- storage, migration, export and import ----------
function uid(prefix) { return prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function backupRaw(raw) { try { if (raw) localStorage.setItem(BACKUP_KEY, raw); } catch (e) { /* storage full or blocked */ } }
function saveData() {
    try {
        appData.savedAt = new Date().toISOString();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
        storageOk = true;
    } catch (e) { storageOk = false; }
    return storageOk;
}
// Fill gaps so that data from an older or hand-edited file cannot break the renderers. User values are kept.
function ensureShape(d) {
    if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('The data is not an object.');
    const def = makeDefaultData();
    ['trip', 'fx'].forEach(k => {
        if (!d[k] || typeof d[k] !== 'object' || Array.isArray(d[k])) d[k] = def[k];
        else Object.keys(def[k]).forEach(f => { if (d[k][f] === undefined) d[k][f] = def[k][f]; });
    });
    if (!d.fx.rates || typeof d.fx.rates !== 'object') d.fx.rates = def.fx.rates;
    Object.keys(def.fx.rates).forEach(c => { if (d.fx.rates[c] === undefined) d.fx.rates[c] = def.fx.rates[c]; });
    if (!d.packages || typeof d.packages !== 'object') d.packages = def.packages;
    TIERS.forEach(t => {
        if (!d.packages[t] || typeof d.packages[t] !== 'object') d.packages[t] = def.packages[t];
        ['flights', 'hotels'].forEach(k => { if (!d.packages[t][k] || typeof d.packages[t][k] !== 'object') d.packages[t][k] = {}; });
        if (!d.packages[t].foodTier) d.packages[t].foodTier = t;
        if (!d.packages[t].label) d.packages[t].label = def.packages[t].label;
        if (d.packages[t].cruise === undefined) d.packages[t].cruise = def.packages[t].cruise;
    });
    ['travellers', 'stays', 'hotels', 'flights', 'flightOptions', 'tickets', 'ticketOptions', 'itinerary', 'checklist', 'openQuestions', 'checklistGroups'].forEach(k => {
        if (!Array.isArray(d[k])) d[k] = def[k];
    });
    ['travellers', 'stays', 'hotels', 'flights', 'flightOptions', 'tickets', 'ticketOptions', 'itinerary', 'checklist', 'openQuestions'].forEach(k => {
        d[k] = d[k].filter(x => x && typeof x === 'object');
        const seen = {};
        d[k].forEach(x => { if (typeof x.id !== 'string' || !x.id || seen[x.id]) x.id = uid(k.slice(0, 3)); seen[x.id] = true; });
    });
    // Cruise: 3-night sailings only, and no inside cabin (both were removed by decision), so hand-edited or imported data cannot bring them back.
    if (!d.cruise || typeof d.cruise !== 'object' || Array.isArray(d.cruise)) d.cruise = def.cruise;
    else Object.keys(def.cruise).forEach(k => { if (d.cruise[k] === undefined) d.cruise[k] = def.cruise[k]; });
    d.cruise.id = 'cruise';
    d.cruise.nights = def.cruise.nights;
    if (!Array.isArray(d.cruiseOptions)) d.cruiseOptions = def.cruiseOptions;
    d.cruiseOptions = d.cruiseOptions.filter(o => o && typeof o === 'object' && !/inside/i.test(String(o.cabin)));
    d.cruiseOptions.forEach(o => { if (typeof o.id !== 'string' || !o.id) o.id = uid('cru'); o.fare = isNum(o.fare) ? o.fare : null; });
    if (d.cruise.optionId && !byId(d.cruiseOptions, d.cruise.optionId)) d.cruise.optionId = null;
    d.itinerary.forEach(e => { ['city', 'overnight'].forEach(k => { if (typeof e[k] !== 'string') e[k] = ''; }); if (ITIN_TYPES.indexOf(e.type) < 0) e.type = ''; });
    d.stays.forEach(s => { s.shipNights = Number.isInteger(s.shipNights) && s.shipNights > 0 ? s.shipNights : 0; });
    if (!Array.isArray(d.extras)) d.extras = def.extras;
    d.extras = d.extras.filter(x => x && typeof x === 'object');
    d.extras.forEach(x => {
        x.enabled = !!x.enabled;
        x.amount = isNum(x.amount) ? x.amount : null;
        x.actual = isNum(x.actual) ? x.actual : null;
        if (BOOKING_STATUSES.indexOf(x.booking) < 0) x.booking = 'idea';
        ['label', 'what', 'hint'].forEach(k => { if (typeof x[k] !== 'string') x[k] = ''; });
    });
    d.stays.forEach(s => { if (FOOD_LEVELS.indexOf(s.foodTier) < 0) s.foodTier = 'mid'; if (typeof s.transportOn !== 'boolean') s.transportOn = true; });
    d.stays.forEach(s => { if (!s.food || typeof s.food !== 'object') s.food = {}; TIERS.forEach(t => { if (!Array.isArray(s.food[t])) s.food[t] = [0, 0]; }); });
    [d.hotels, d.ticketOptions].forEach(arr => arr.forEach(o => { ['low', 'high'].forEach(k => { if (!o[k] || typeof o[k] !== 'object') o[k] = { amt: null, cur: 'GBP' }; }); }));
    d.checklist.forEach(c => { if (c.group && d.checklistGroups.indexOf(c.group) < 0) d.checklistGroups.push(c.group); c.done = !!c.done; });
    return d;
}
// MIGRATIONS[n] upgrades data from schema n-1 to n. Add MIGRATIONS[2] and raise SCHEMA_VERSION to change the format.
const MIGRATIONS = {
    // 0 -> 1: data with no schemaVersion (older or hand-made files). Keep what is there, fill the rest from the defaults.
    1: function (d) {
        const def = makeDefaultData();
        Object.keys(def).forEach(k => { if (d[k] === undefined) d[k] = def[k]; });
        return d;
    },
    // 1 -> 2: food level per city (was trip.foodTier), local transport on/off per city, optional extras. Every other user value is kept.
    2: function (d) {
        const tier = d.trip && FOOD_LEVELS.indexOf(d.trip.foodTier) >= 0 ? d.trip.foodTier : 'mid';
        if (Array.isArray(d.stays)) d.stays.forEach(s => { if (s && typeof s === 'object') { if (s.foodTier === undefined) s.foodTier = tier; if (s.transportOn === undefined) s.transportOn = true; } });
        if (d.extras === undefined) d.extras = makeDefaultExtras();
        if (d.trip && typeof d.trip === 'object') delete d.trip.foodTier;
        return d;
    },
    // 2 -> 3: the Disney cruise itinerary (Option B3). User entries are kept and defaults the user has not edited move to the new plan. See js/legacy.js.
    3: function (d) { return migrateToCruisePlan(d); }
};
let migrationNotes = [];
function migrateData(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('The data is not an object.');
    let d = raw;
    let v = Number.isInteger(d.schemaVersion) && d.schemaVersion >= 0 ? d.schemaVersion : 0;
    if (v > SCHEMA_VERSION) throw new Error('The data is from a newer version of the planner (schema ' + v + ', this one reads up to ' + SCHEMA_VERSION + ').');
    while (v < SCHEMA_VERSION) { d = MIGRATIONS[v + 1](d); v++; d.schemaVersion = v; }
    return ensureShape(d);
}
// The original page stored ticks by position. Map them onto the stable ids.
function applyLegacyChecklist(d) {
    let raw = null;
    try { raw = localStorage.getItem(LEGACY_CHECKLIST_KEY); } catch (e) { return 0; }
    if (!raw) return 0;
    let state;
    try { state = JSON.parse(raw); } catch (e) { return 0; }
    let n = 0;
    Object.keys(state || {}).forEach(k => {
        const it = state[k] && LEGACY_CHECK_MAP[k] ? byId(d.checklist, LEGACY_CHECK_MAP[k]) : null;
        if (it) { it.done = true; n++; }
    });
    return n;
}
function loadData() {
    let raw = null;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch (e) { storageOk = false; }
    let d = null;
    if (raw) {
        try {
            const parsed = JSON.parse(raw);
            const before = Number.isInteger(parsed.schemaVersion) ? parsed.schemaVersion : 0;
            migrationNotes = [];
            if (before < SCHEMA_VERSION) backupRaw(raw);
            d = migrateData(parsed);
            if (before < SCHEMA_VERSION) loadNotice = 'Your saved data was upgraded from schema ' + before + ' to ' + SCHEMA_VERSION + '. The old copy is kept as a snapshot (Data tab). ' + migrationNotes.join(' ');
        } catch (e) {
            backupRaw(raw);
            loadNotice = 'Saved data could not be read (' + e.message + '). It is kept as a snapshot (Data tab) and the defaults are loaded.';
            d = null;
        }
    }
    if (!d) {
        d = makeDefaultData();
        if (!raw) { const n = applyLegacyChecklist(d); if (n) loadNotice = n + ' ticks from the original page\u2019s checklist were carried over.'; }
    }
    appData = d;
    saveData();
    return d;
}
function exportJSON() {
    return JSON.stringify({ app: 'asia-disney-planner', exportedAt: new Date().toISOString(), schemaVersion: SCHEMA_VERSION, data: appData }, null, 2);
}
// Returns { ok, message }. On failure nothing is changed.
function importData(text) {
    let parsed;
    try { parsed = JSON.parse(text); } catch (e) { return { ok: false, message: 'That file is not valid JSON.' }; }
    if (parsed && parsed.app === 'asia-disney-planner' && parsed.data) parsed = parsed.data;
    let d;
    try { d = migrateData(parsed); } catch (e) { return { ok: false, message: e.message }; }
    try { backupRaw(localStorage.getItem(STORAGE_KEY)); } catch (e) { /* ignore */ }
    appData = d;
    saveData();
    return { ok: true, message: 'Imported. The previous data is kept as a snapshot.' };
}
function restoreSnapshot() {
    let raw = null;
    try { raw = localStorage.getItem(BACKUP_KEY); } catch (e) { /* ignore */ }
    if (!raw) return { ok: false, message: 'There is no snapshot.' };
    let d;
    try { d = migrateData(JSON.parse(raw)); } catch (e) { return { ok: false, message: 'The snapshot could not be read: ' + e.message }; }
    backupRaw(JSON.stringify(appData));
    appData = d;
    saveData();
    return { ok: true, message: 'Snapshot restored. The data it replaced is now the snapshot.' };
}
function resetData() {
    try { backupRaw(localStorage.getItem(STORAGE_KEY)); } catch (e) { /* ignore */ }
    appData = makeDefaultData();
    saveData();
}
