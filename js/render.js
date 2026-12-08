// Rendering. Every user-entered value goes through esc() before it is placed in HTML.
const TABS = [['overview', 'Overview'], ['flights', 'Flights'], ['hotels', 'Hotels'], ['cruise', 'Disney cruise'], ['tickets', 'Park tickets'], ['itinerary', 'Itinerary'], ['budget', 'Budget'], ['checklist', 'Checklist'], ['facts', 'Facts and sources'], ['data', 'Backup']];
let activeTab = 'overview';

function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}
function getPath(o, path) { return path.split('.').reduce((a, k) => (a === null || a === undefined ? a : a[k]), o); }

// ----- form controls. Each carries data-c (collection), data-id, data-f (field path) and data-t (value type) for the delegated handlers in actions.js -----
function bindAttrs(c, id, f, t) { return 'data-c="' + esc(c) + '" data-id="' + esc(id) + '" data-f="' + esc(f) + '" data-t="' + (t || 't') + '"'; }
function inputHtml(c, id, f, value, label, o) {
    o = o || {};
    const type = o.type || 'text';
    const t = o.t || (type === 'number' ? 'n' : type === 'date' ? 'd' : type === 'time' ? 'tm' : 't');
    const extra = (o.min !== undefined ? ' min="' + o.min + '"' : '') + (o.step ? ' step="' + o.step + '"' : '') + (o.inputmode ? ' inputmode="' + o.inputmode + '"' : '') + (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : '');
    return '<label class="fld ' + (o.cls || '') + '"><span>' + esc(label) + '</span><input type="' + type + '" ' + bindAttrs(c, id, f, t) + ' value="' + esc(value) + '"' + extra + '></label>';
}
function numHtml(c, id, f, value, label, o) { return inputHtml(c, id, f, isNum(value) ? value : '', label, Object.assign({ type: 'number', min: 0, step: 'any', inputmode: 'decimal' }, o || {})); }
function selectHtml(c, id, f, value, options, label, o) {
    o = o || {};
    const opts = options.map(op => { const v = Array.isArray(op) ? op[0] : op; const l = Array.isArray(op) ? op[1] : op; return '<option value="' + esc(v) + '"' + (String(v) === String(value === null || value === undefined ? '' : value) ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('');
    return '<label class="fld ' + (o.cls || '') + '"><span>' + esc(label) + '</span><select ' + bindAttrs(c, id, f, o.t || 't') + '>' + opts + '</select></label>';
}
function areaHtml(c, id, f, value, label, rows) {
    return '<label class="fld wide"><span>' + esc(label) + '</span><textarea ' + bindAttrs(c, id, f, 't') + ' rows="' + (rows || 2) + '">' + esc(value) + '</textarea></label>';
}
function checkHtml(c, id, f, checked, label) {
    return '<label class="chk"><input type="checkbox" ' + bindAttrs(c, id, f, 'b') + (checked ? ' checked' : '') + '><span>' + esc(label) + '</span></label>';
}
function btn(action, id, text, cls, aria) {
    return '<button type="button" class="btn ' + (cls || '') + '" data-a="' + action + '" data-id="' + esc(id || '') + '"' + (aria ? ' aria-label="' + esc(aria) + '"' : '') + '>' + esc(text) + '</button>';
}

// ----- sources and verification -----
function sourceLinks(src) {
    if (!src || src === 'n/a') return '<span class="muted">no source found</span>';
    return String(src).split(/\s*;\s*/).filter(Boolean).map(u => {
        if (!/^https?:\/\//i.test(u)) return '<span>' + esc(u) + '</span>';
        let label = u;
        try { const x = new URL(u); label = x.hostname.replace(/^www\./, '') + (x.pathname.length > 1 ? x.pathname.slice(0, 28) + (x.pathname.length > 28 ? '\u2026' : '') : ''); } catch (e) { /* keep url */ }
        return '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + '</a>';
    }).join(' ');
}
function badge(status) { return '<span class="badge st-' + esc(status) + '">' + esc(status) + '</span>'; }
function verifyLine(o) { return '<span class="vline">' + badge(o.verification || 'unverified') + ' <span class="muted">checked ' + esc(o.checked || 'n/a') + '</span> ' + sourceLinks(o.source) + '</span>'; }
function sourceEditor(c, o) {
    return '<details class="more"><summary>Source, status and notes</summary><div class="grid">' +
        selectHtml(c, o.id, 'verification', o.verification, VERIFICATION, 'Verification status') +
        inputHtml(c, o.id, 'checked', o.checked, 'Date checked', { type: 'date', t: 'd' }) +
        inputHtml(c, o.id, 'source', o.source, 'Source URL (separate several with ;)', { cls: 'wide' }) +
        areaHtml(c, o.id, 'note', o.note, 'Notes and basis', 3) + '</div></details>';
}

// ----- header and countdown -----
function renderHeader() {
    const d = appData;
    const names = d.travellers.map(t => t.name).filter(Boolean).join(' and ');
    const tabs = TABS.map(t => '<button type="button" role="tab" id="tab-' + t[0] + '" class="tab" aria-controls="panel-' + t[0] + '" aria-selected="' + (t[0] === activeTab ? 'true' : 'false') + '" tabindex="' + (t[0] === activeTab ? '0' : '-1') + '" data-tab="' + t[0] + '">' + esc(t[1]) + '</button>').join('');
    document.getElementById('header').innerHTML =
        '<h1>' + esc(d.trip.name) + '</h1>' +
        '<p class="sub">' + esc(names) + ' &middot; ' + esc(d.trip.origin) + ' to ' + esc(d.stays.map(s => s.city).join(', ')) + ' and back</p>' +
        '<div class="countdown" role="timer" aria-label="Time until departure"><div class="cd"><b id="cd-d">-</b><span>days</span></div><div class="cd"><b id="cd-h">-</b><span>hours</span></div><div class="cd"><b id="cd-m">-</b><span>minutes</span></div><div class="cd"><b id="cd-s">-</b><span>seconds</span></div></div>' +
        '<p class="sub" id="cd-sub"></p>' +
        '<p class="banner">Planning only. Nothing is booked. Prices are 2026/27 figures seen on ' + esc(CHECKED) + '; no 2028 prices exist yet.</p>' +
        '<p class="banner" data-cruise-banner>Cruise: the sailing date (' + esc(fmtDate(appData.cruise.sailDate)) + '), the fares and every 2028 cruise fact are reference figures from the 2027 pattern and 2026/27 fares. 2028 sailings are not on sale (latest on sale Thu 30 Dec 2027). Edit them on the Disney cruise tab.</p>' +
        '<div class="tabs" role="tablist" aria-label="Planner sections">' + tabs + '</div>';
}
function renderCountdown() {
    const d = appData;
    const f = d.flights[0];
    const el = document.getElementById('cd-sub');
    if (!el || !f) return;
    const target = departureMs(d);
    const set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
    if (isNaN(target)) { ['cd-d', 'cd-h', 'cd-m', 'cd-s'].forEach(i => set(i, '-')); el.textContent = 'Set a valid date, time and time zone on the first flight to start the countdown.'; return; }
    const p = countdownParts(target, Date.now());
    set('cd-d', p.d); set('cd-h', p.h); set('cd-m', p.m); set('cd-s', p.s);
    const tzs = [f.depTz];
    if (d.flights[0].arrTz && d.flights[0].arrTz !== f.depTz) tzs.push(d.flights[0].arrTz);
    el.textContent = (p.past ? 'Departed ' : 'Departs ') + fmtInZone(target, f.depTz) + ' (' + f.depTz + '), which is ' + fmtInZone(target, 'UTC') + '. Counting ' + (p.past ? 'since' : 'to') + ' the first flight.';
}

// ----- overview -----
function renderHeadline() {
    const d = appData;
    const n = partySize(d);
    const cols = TIERS.map(t => { const x = computeTotals(d, t); return '<div class="pk"><h3>' + esc(d.packages[t].label) + '</h3><p class="big">' + esc(fmtRange(x.total.low, x.total.high)) + '</p><p class="muted">total for ' + n + ' ' + (n === 1 ? 'person' : 'people') + ', including ' + esc(String(d.trip.contingencyPct)) + '% contingency</p></div>'; });
    const pl = computeTotals(d, 'plan');
    const a = computeActuals(d);
    cols.push('<div class="pk plan"><h3>My plan</h3><p class="big">' + esc(fmtRange(pl.total.low, pl.total.high)) + '</p><p class="muted">booked so far ' + esc(fmtGBP(a.total.actual)) + '; forecast ' + esc(fmtGBP(a.total.forecast)) + '</p></div>');
    return '<div class="pkgs">' + cols.join('') + '</div>';
}
function renderChecks() {
    const issues = consistencyIssues(appData);
    return issues.length ? '<ul class="issues">' + issues.map(i => '<li>' + esc(i) + '</li>').join('') + '</ul>' : '<p class="ok">No date or night-count problems found. Flights, hotel stays and itinerary agree.</p>';
}
function renderOverview() {
    const d = appData;
    const f1 = d.flights[0];
    const sd = stayDates(d);
    const travellers = d.travellers.map((t, i) => '<div class="grid row">' +
        inputHtml('travellers', t.id, 'name', t.name, 'Traveller ' + (i + 1) + ' name') +
        inputHtml('travellers', t.id, 'passport', t.passport, 'Passport (for entry rules)') +
        (d.travellers.length > 1 ? btn('del-traveller', t.id, 'Remove', 'danger', 'Remove traveller ' + t.name) : '') + '</div>').join('');
    const route = sd.map((x, i) => {
        const s = x.stay;
        return '<div class="grid row">' +
            inputHtml('stays', s.id, 'city', s.city, 'Stop ' + (i + 1) + ' city') +
            inputHtml('stays', s.id, 'country', s.country, 'Country') +
            inputHtml('stays', s.id, 'nights', s.nights, 'Hotel nights', { type: 'number', t: 'i', min: 0, step: 1, inputmode: 'numeric' }) +
            selectHtml('stays', s.id, 'cur', s.cur, CURRENCIES, 'Local currency') +
            '<p class="calc"><span class="muted">Stay</span> <span data-stay-dates="' + esc(s.id) + '">' + esc(fmtDate(x.checkIn, false) + ' to ' + fmtDate(x.checkOut, false)) + '</span>' + (s.shipNights > 0 ? ' <span class="muted">(includes ' + esc(s.shipNights) + ' nights on the ship)</span>' : '') + '</p>' +
            '<div class="btns">' + (i > 0 ? btn('up-stay', s.id, 'Move up', '', 'Move ' + s.city + ' earlier') : '') + (i < d.stays.length - 1 ? btn('down-stay', s.id, 'Move down', '', 'Move ' + s.city + ' later') : '') + btn('del-stay', s.id, 'Remove', 'danger', 'Remove stop ' + s.city) + '</div></div>';
    }).join('');
    const q = d.openQuestions.map(x => '<div class="grid row">' + checkHtml('openQuestions', x.id, 'resolved', x.resolved, 'Resolved') + '<p class="wide">' + esc(x.text) + '</p>' + areaHtml('openQuestions', x.id, 'answer', x.answer, 'Your answer or notes', 2) + '</div>').join('');
    const rec = REFERENCE.recommendation;
    return '<section class="card"><h2>Totals at a glance</h2><div id="headline">' + renderHeadline() + '</div><p class="muted">Ranges are low to high for the whole party in GBP. See the Budget tab for the breakdown, local currency and actual costs.</p></section>' +
        '<section class="card"><h2>Trip</h2><div class="grid">' +
        inputHtml('trip', '', 'name', d.trip.name, 'Trip name') + inputHtml('trip', '', 'origin', d.trip.origin, 'Departure city') +
        numHtml('trip', '', 'rooms', d.trip.rooms, 'Rooms', { t: 'i', min: 1, step: 1, inputmode: 'numeric' }) + '</div>' +
        '<h3>Departure (first flight)</h3><div class="grid">' +
        inputHtml('flights', f1.id, 'depDate', f1.depDate, 'Departure date', { type: 'date' }) + inputHtml('flights', f1.id, 'depTime', f1.depTime, 'Departure time (local, 24h)', { type: 'time' }) + inputHtml('flights', f1.id, 'depTz', f1.depTz, 'Departure time zone (IANA name)', { placeholder: 'Europe/London' }) + '</div>' +
        '<p class="muted">Changing the departure date moves every other flight, ticket and itinerary date by the same number of days. The countdown uses this date, time and zone. The time is a placeholder until a flight is booked.</p></section>' +
        '<section class="card"><h2>Travellers</h2>' + travellers + btn('add-traveller', '', 'Add traveller') + '<p class="muted">Party size drives every total. Entry rules in the Facts tab assume British passports for both travellers until the passport question below is answered.</p></section>' +
        '<section class="card"><h2>Route and nights</h2>' + route + btn('add-stay', '', 'Add stop') +
        '<p class="calc" id="night-summary">' + esc(nightSummary()) + '</p></section>' +
        '<section class="card"><h2>Checks</h2><div id="checks" aria-live="polite">' + renderChecks() + '</div></section>' +
        '<section class="card"><h2>Main risks</h2><ul data-risks>' + REFERENCE.risks.map(r => '<li><strong>' + esc(r.title) + '.</strong> ' + esc(r.text) + ' ' + badge(r.status) + ' <span class="muted">checked ' + esc(REFERENCE.checked) + '</span> ' + sourceLinks(r.source) + '</li>').join('') + '</ul></section>' +
        '<section class="card"><h2>Date and route recommendation</h2><p><strong>' + esc(rec.verdict) + '</strong></p><p class="muted">The agreed Option B3 plan, from the cruise report. Dates stay editable above.</p><ul>' + rec.reasons.map(r => '<li>' + esc(r) + '</li>').join('') + '</ul><h3>Watch-points</h3><ul>' + rec.watch.map(r => '<li>' + esc(r) + '</li>').join('') + '</ul></section>' +
        '<section class="card"><h2>Open questions</h2>' + q + btn('add-question', '', 'Add question') + '</section>';
}
function nightSummary() {
    const d = appData;
    const start = tripStart(d), end = tripEnd(d);
    const hn = totalHotelNights(d);
    const first = d.flights[0];
    const air = first && isDate(first.depDate) && isDate(first.arrDate) ? diffDays(first.depDate, first.arrDate) : 0;
    const sn = totalShipNights(d);
    return hn + ' hotel nights' + (sn > 0 ? ' + ' + sn + ' night' + (sn > 1 ? 's' : '') + ' on the ship' : '') + (air > 0 ? ' + ' + air + ' night' + (air > 1 ? 's' : '') + ' on the outbound flight' : '') + '. ' + (isDate(start) && isDate(end) ? fmtDate(start) + ' to ' + fmtDate(end) + ', ' + (diffDays(start, end) + 1) + ' calendar days.' : '');
}

// ----- shared item controls -----
function bookingControls(c, it, what) {
    return '<div class="grid status">' +
        selectHtml(c, it.id, 'booking', it.booking, BOOKING_STATUSES, 'Booking status') +
        numHtml(c, it.id, 'actual', it.actual, 'Cost entered (GBP, whole party)') +
        '<p class="calc muted">' + (it.booking === 'booked' ? (isNum(it.actual) ? 'Counted as actual.' : 'Booked, but no cost entered yet.') : 'Not booked: not counted as actual.') + '</p></div>';
}
function gbpRange(o) {
    const lo = toGBP(o.low, appData.fx), hi = toGBP(o.high, appData.fx);
    return lo === null ? 'no price' : '\u2248 ' + fmtRange(lo, hi === null ? lo : hi);
}

// ----- flights -----
function renderFlights() {
    const d = appData;
    const n = partySize(d);
    return '<section class="card"><h2>Flights</h2><p class="muted">Fares below are per person. Totals multiply by ' + n + '. No fare for Oct/Nov 2028 is on sale, so every fare is a 2026/27 reference price. The return flight (Singapore to London) is priced inside leg 1 because the sources only give return fares, used as a stand-in for the long-haul pair (London to Tokyo out, Singapore to London home). It is a stand-in return fare, not an open-jaw quote. Hong Kong to Singapore is economy only.</p>' +
        btn('add-flight', '', 'Add flight') + '</section>' +
        d.flights.map((f, i) => {
            const opts = d.flightOptions.filter(o => o.legId === f.id);
            const sel = byId(d.flightOptions, f.optionId);
            const optSelect = f.bundledWith ? '<p class="calc">Priced inside ' + esc((byId(d.flights, f.bundledWith) || {}).from || 'another flight') + ' (see that leg).</p>' :
                selectHtml('flights', f.id, 'optionId', f.optionId || '', [['', 'No option chosen']].concat(opts.map(o => [o.id, o.cabin + ': ' + o.label + ' (' + (isNum(o.low) ? fmtRange(o.low, isNum(o.high) ? o.high : o.low) : 'no price') + ' pp)'])), 'Fare option for the plan', { cls: 'wide' });
            return '<section class="card"><h2>Flight ' + (i + 1) + ': ' + esc(f.from) + ' to ' + esc(f.to) + '</h2>' +
                '<div class="grid">' + inputHtml('flights', f.id, 'from', f.from, 'From') + inputHtml('flights', f.id, 'to', f.to, 'To') +
                (i === 0 ? '<p class="calc muted wide">Departure date, time and zone are edited in the Overview tab.</p>' : inputHtml('flights', f.id, 'depDate', f.depDate, 'Departure date', { type: 'date' }) + inputHtml('flights', f.id, 'depTime', f.depTime, 'Departure time (local)', { type: 'time' }) + inputHtml('flights', f.id, 'depTz', f.depTz, 'Departure time zone')) +
                inputHtml('flights', f.id, 'arrDate', f.arrDate, 'Arrival date', { type: 'date' }) + inputHtml('flights', f.id, 'arrTime', f.arrTime, 'Arrival time (local)', { type: 'time' }) + inputHtml('flights', f.id, 'arrTz', f.arrTz, 'Arrival time zone') +
                inputHtml('flights', f.id, 'airline', f.airline, 'Airline') + inputHtml('flights', f.id, 'flightNo', f.flightNo, 'Flight number') + '</div>' +
                '<div class="grid">' + optSelect + '</div>' + bookingControls('flights', f) +
                areaHtml('flights', f.id, 'notes', f.notes, 'Notes (times are placeholders until booked)', 3) +
                (f.bundledWith ? '' : '<h3>Fare options (per person)</h3>' + opts.map(o => flightOptionRow(o)).join('') + btn('add-flightopt', f.id, 'Add fare option')) +
                '<div class="btns">' + btn('del-flight', f.id, 'Remove this flight', 'danger') + '</div></section>';
        }).join('');
}
function flightOptionRow(o) {
    return '<div class="opt"><div class="grid">' +
        inputHtml('flightOptions', o.id, 'label', o.label, 'Description', { cls: 'wide' }) +
        selectHtml('flightOptions', o.id, 'cabin', o.cabin, CABINS, 'Cabin') +
        numHtml('flightOptions', o.id, 'low', o.low, 'Low fare (GBP pp)') + numHtml('flightOptions', o.id, 'high', o.high, 'High fare (GBP pp)') + '</div>' +
        '<p class="calc">' + (isNum(o.low) ? esc(fmtRange(o.low, isNum(o.high) ? o.high : o.low)) + ' per person' : 'No price found') + ' ' + verifyLine(o) + '</p>' + sourceEditor('flightOptions', o) +
        '<div class="btns">' + btn('del-flightopt', o.id, 'Remove option', 'danger', 'Remove fare option ' + o.label) + '</div></div>';
}

// ----- hotels -----
function renderHotels() {
    const d = appData;
    const sd = stayDates(d);
    return '<section class="card"><h2>Hotels</h2><p class="muted">Nightly rates are for one room for two, converted at the rates in the Budget tab (' + esc(d.fx.date) + '). On-site means a Disney resort hotel. The plan picks one option per stop. Package choices (Budget, Mid, Premium) are listed in the Budget tab.</p></section>' +
        sd.map(x => {
            const s = x.stay;
            const opts = d.hotels.filter(h => h.stayId === s.id);
            return '<section class="card"><h2>' + esc(s.city) + ': ' + esc(s.nights) + ' hotel nights</h2><p class="calc">Stay: ' + esc(fmtDate(x.checkIn)) + ' to ' + esc(fmtDate(x.checkOut)) + (s.shipNights > 0 ? ' (' + esc(s.shipNights) + ' of those nights are on the ship, so the hotel nights are not consecutive)' : '') + '</p>' + noBudgetNote(opts) +
                '<div class="grid">' + selectHtml('stays', s.id, 'hotelOptionId', s.hotelOptionId || '', [['', 'No option chosen']].concat(opts.map(o => [o.id, o.tier + ', ' + o.type + ': ' + o.name])), 'Hotel option for the plan', { cls: 'wide' }) + '</div>' +
                bookingControls('stays', s) + areaHtml('stays', s.id, 'notes', s.notes, 'Notes (confirmation number, address)', 2) +
                '<h3>Hotel options</h3>' + opts.map(o => hotelOptionRow(o)).join('') + btn('add-hotel', s.id, 'Add hotel option') + '</section>';
        }).join('');
}
// A stop with no budget-level hotel: the Budget preset uses the Mid option instead.
function noBudgetNote(opts) {
    return opts.length && !opts.some(o => o.tier === 'budget') ? '<p class="muted" data-no-budget>No budget-level hotel is offered here. The Budget preset uses the Mid option.</p>' : '';
}
function moneyInputs(c, o, key, label) {
    return numHtml(c, o.id, key + '.amt', o[key] && o[key].amt, label) + selectHtml(c, o.id, key + '.cur', o[key] && o[key].cur, CURRENCIES, label + ' currency');
}
function hotelOptionRow(o) {
    return '<div class="opt"><div class="grid">' +
        inputHtml('hotels', o.id, 'name', o.name, 'Hotel', { cls: 'wide' }) +
        selectHtml('hotels', o.id, 'type', o.type, ['on-site', 'off-site'], 'Location') + selectHtml('hotels', o.id, 'tier', o.tier, TIERS, 'Tier') +
        moneyInputs('hotels', o, 'low', 'Low nightly rate') + moneyInputs('hotels', o, 'high', 'High nightly rate') + '</div>' +
        '<p class="calc">Per night: ' + esc(fmtLocalRange(o.low, o.high)) + ' (' + esc(gbpRange(o)) + ') ' + verifyLine(o) + '</p>' + sourceEditor('hotels', o) +
        '<div class="btns">' + btn('del-hotel', o.id, 'Remove option', 'danger', 'Remove hotel option ' + o.name) + '</div></div>';
}

// ----- tickets -----
function renderTickets() {
    const d = appData;
    const parks = Array.from(new Set(d.ticketOptions.map(o => o.park)));
    return '<section class="card"><h2>Park tickets</h2><p class="muted">Adult prices per person for 2026/27 (no 2028 prices exist). Tokyo tickets are date-based. Shanghai tickets are real-name: bring the original passports. Premier Access is not included. Default budget: 7 park days. Tokyo has 3 separate 1-day tickets (1 Disneyland, 2 DisneySea) because no multi-day Tokyo price is verified. Shanghai and Hong Kong have a 2-day ticket each.</p>' + btn('add-ticket', '', 'Add ticket') + '</section>' +
        d.tickets.map(t => {
            const opts = d.ticketOptions.filter(o => o.park === t.park);
            return '<section class="card"><h2>' + esc(t.park) + '</h2><div class="grid">' +
                selectHtml('tickets', t.id, 'park', t.park, parks.indexOf(t.park) < 0 ? parks.concat([t.park]) : parks, 'Park') +
                selectHtml('tickets', t.id, 'optionId', t.optionId || '', [['', 'No option chosen']].concat(opts.map(o => [o.id, o.kind + ' (' + (isNum(o.low.amt) ? fmtLocalRange(o.low, o.high) : 'no price') + ' pp)'])), 'Ticket type') +
                inputHtml('tickets', t.id, 'date', t.date, 'Park day', { type: 'date' }) + numHtml('tickets', t.id, 'qty', t.qty, 'Tickets', { t: 'i', min: 0, step: 1, inputmode: 'numeric' }) + '</div>' +
                bookingControls('tickets', t) + areaHtml('tickets', t.id, 'notes', t.notes, 'Notes', 2) + '<div class="btns">' + btn('del-ticket', t.id, 'Remove ticket', 'danger') + '</div></section>';
        }).join('') +
        '<section class="card"><h2>Ticket price options</h2>' + d.ticketOptions.map(o => ticketOptionRow(o)).join('') + btn('add-ticketopt', '', 'Add ticket option') + '</section>';
}
function ticketOptionRow(o) {
    return '<div class="opt"><div class="grid">' +
        inputHtml('ticketOptions', o.id, 'park', o.park, 'Park') + inputHtml('ticketOptions', o.id, 'kind', o.kind, 'Ticket type (1-day, 2-day)') +
        moneyInputs('ticketOptions', o, 'low', 'Low price pp') + moneyInputs('ticketOptions', o, 'high', 'High price pp') + '</div>' +
        '<p class="calc"><strong>' + esc(o.park) + ' ' + esc(o.kind) + '</strong>: ' + esc(fmtLocalRange(o.low, o.high)) + ' (' + esc(gbpRange(o)) + ' per person) ' + verifyLine(o) + '</p>' + sourceEditor('ticketOptions', o) +
        '<div class="btns">' + btn('del-ticketopt', o.id, 'Remove option', 'danger', 'Remove ticket option ' + o.park + ' ' + o.kind) + '</div></div>';
}

// ----- itinerary -----
function weekdayOf(date) { return isDate(date) ? WEEKDAYS[new Date(date + 'T00:00:00Z').getUTCDay()] : ''; }
function typeBadge(t) { return t ? '<span class="typ typ-' + esc(t) + '">' + esc(t) + '</span>' : '<span class="muted">-</span>'; }
function renderItinerary() {
    const d = appData;
    const table = '<div class="tablewrap"><table data-itin-table><thead><tr><th scope="col">Day</th><th scope="col">Date</th><th scope="col">Weekday</th><th scope="col">City</th><th scope="col">Type</th><th scope="col">Plan</th><th scope="col">Overnight</th></tr></thead><tbody>' +
        d.itinerary.map((e, i) => '<tr><th scope="row">' + (i + 1) + '</th><td>' + esc(fmtDate(e.date, false)) + '</td><td>' + esc(weekdayOf(e.date)) + '</td><td>' + esc(e.city) + '</td><td>' + typeBadge(e.type) + '</td><td>' + esc(e.title) + '</td><td>' + esc(e.overnight) + '</td></tr>').join('') +
        '</tbody></table></div>';
    return '<section class="card"><h2>Itinerary: Option B3, cruise last</h2><p class="muted">Day types: <strong>park</strong> is a Disney park day, <strong>city</strong> a full non-park day, <strong>cruise</strong> is boarding, at sea or leaving the ship, <strong>travel</strong> is a flight day. The cruise days (6 to 9 Nov) are reference dates: ' + esc(REFERENCE.cruiseNotice) + '</p>' + table + '</section>' +
        '<section class="card"><h2>Edit the days</h2><p class="muted">Edit any entry. Each day has a notes field. Entries are saved as you type. The table above follows your edits.</p>' + btn('add-day', '', 'Add day') + '</section>' +
        d.itinerary.map((e, i) => '<section class="card day"><h3>Day ' + (i + 1) + ': ' + esc(fmtDate(e.date)) + '</h3><div class="grid">' +
            inputHtml('itinerary', e.id, 'date', e.date, 'Date', { type: 'date' }) + inputHtml('itinerary', e.id, 'title', e.title, 'Title', { cls: 'wide' }) +
            inputHtml('itinerary', e.id, 'city', e.city, 'City') + selectHtml('itinerary', e.id, 'type', e.type, [['', 'Not set']].concat(ITIN_TYPES), 'Day type') + inputHtml('itinerary', e.id, 'overnight', e.overnight, 'Overnight') + '</div>' +
            areaHtml('itinerary', e.id, 'desc', e.desc, 'Plan', 3) + areaHtml('itinerary', e.id, 'notes', e.notes, 'Notes for this day', 2) +
            '<div class="btns">' + btn('del-day', e.id, 'Remove day', 'danger', 'Remove day ' + (i + 1)) + '</div></section>').join('');
}

// ----- cruise -----
// Cost of one cabin for the whole party in GBP, rounded the same way as the totals. Null if the fare is empty.
function cruiseGbp(d, o) {
    const cc = cruiseCost(d, o);
    if (!cc) return null;
    const l = mkLine(d, 'cruise', '', { amt: cc.low, cur: cc.cur }, { amt: cc.high, cur: cc.cur }, o.id, true);
    return { low: l.low, high: l.high, cc: cc };
}
function renderCruise() {
    const d = appData, c = d.cruise;
    const cs = stayDates(d).find(x => x.stay.shipNights > 0);
    const end = isDate(c.sailDate) ? addDays(c.sailDate, Math.floor(Number(c.nights) || 0)) : '';
    const cabins = d.cruiseOptions.map(o => {
        const g = cruiseGbp(d, o);
        return '<div class="opt" data-cabin="' + esc(o.id) + '"><h3>' + esc(o.cabin) + '</h3><div class="grid">' +
            numHtml('cruiseOptions', o.id, 'fare', o.fare, 'Fare for two adults sharing (USD, before gratuities)') + '</div>' +
            '<p class="calc">' + (g ? 'Low ' + esc(fmtGBP(g.low)) + ' (fare plus ' + esc(fmtLocal({ amt: g.cc.gratuities, cur: g.cc.cur })) + ' gratuities) to high ' + esc(fmtGBP(g.high)) + ' (' + esc(String(c.highMultiplier)) + ' x fare plus gratuities) for ' + partySize(d) + ' ' + (partySize(d) === 1 ? 'person' : 'people') + '. The high case is an illustrative planning allowance, not a price.' : 'No fare entered, so this cabin is not priced.') + ' ' + verifyLine(o) + '</p>' + sourceEditor('cruiseOptions', o) + '</div>';
    }).join('');
    const chosen = byId(d.cruiseOptions, c.optionId);
    return '<section class="card"><h2>Disney Adventure cruise, ' + esc(c.nights) + ' nights</h2><p class="issues" data-cruise-notice>' + esc(REFERENCE.cruiseNotice) + '</p>' +
        '<p>' + esc(c.ship) + ' round trip from ' + esc(c.port) + '. ' + esc(c.nights) + ' nights only (the 4-night sailings and the inside cabin are not offered). Two adults sharing a stateroom, with gratuities. The cabin used in the plan is chosen in the Budget tab (Mix and match): ' + esc(chosen ? chosen.cabin : 'none') + '.</p>' +
        '<div class="grid">' + inputHtml('cruise', '', 'sailDate', c.sailDate, 'Sailing date (reference, edit when 2028 sailings are published)', { type: 'date', cls: 'wide' }) + '</div>' +
        '<p class="calc" data-sail-dates>Sails ' + esc(fmtDate(c.sailDate)) + ', back in Singapore ' + esc(fmtDate(end)) + (cs ? '. Singapore stay ' + esc(fmtDate(cs.checkIn, false)) + ' to ' + esc(fmtDate(cs.checkOut, false)) : '') + '.</p>' +
        '<div class="grid">' + numHtml('cruise', '', 'gratuityPerNight', c.gratuityPerNight, 'Gratuities, USD per guest per night') + numHtml('cruise', '', 'highMultiplier', c.highMultiplier, 'High case multiplier (illustrative)', { min: 1 }) + '</div>' +
        '<p class="muted">Gratuities: US$16 per guest per night (Disney Cruise Line FAQ, verified for the amount; 2028 level unverified). The fares are the lowest published fares in 2026/27 from an independent guide (indicative), converted at 1 GBP = ' + esc(String(d.fx.rates.USD)) + ' USD. Fares include taxes, port fees and government charges. Not included: alcohol, specialty dining, Wi-Fi, spa, most room service and any card fee.</p>' +
        cabins +
        bookingControls('cruise', c) + areaHtml('cruise', 'cruise', 'notes', c.notes, 'Notes (booking reference, port arrival time)', 2) + '</section>' +
        '<section class="card"><h2>When Disney publishes 2028 sailings</h2><ol><li>Find a 3-night Disney Adventure sailing that fits the Singapore days (the plan expects a Monday sailing, back on Thursday).</li><li>Enter the real sailing date above and the real fare for your cabin.</li><li>If the date differs from Mon 6 Nov, move the dates in the Overview and the itinerary so the Singapore hotel nights match. The Checks panel flags a sailing outside the Singapore stay.</li></ol></section>' +
        '<section class="card"><h2>Main risks</h2><ul>' + REFERENCE.risks.map(r => '<li><strong>' + esc(r.title) + '.</strong> ' + esc(r.text) + ' ' + badge(r.status) + ' <span class="muted">checked ' + esc(REFERENCE.checked) + '</span> ' + sourceLinks(r.source) + '</li>').join('') + '</ul></section>';
}

// ----- budget -----
function renderBudgetLive() {
    const d = appData;
    const n = partySize(d);
    const tot = {};
    TIERS.forEach(t => { tot[t] = computeTotals(d, t); });
    tot.plan = computeTotals(d, 'plan');
    const keys = TIERS.concat(['plan']);
    const head = '<tr><th scope="col">Whole party (' + n + ')</th>' + TIERS.map(t => '<th scope="col">' + esc(d.packages[t].label) + '</th>').join('') + '<th scope="col">My plan</th></tr>';
    const rows = CATEGORIES.map(c => '<tr><th scope="row">' + esc(c[1]) + '</th>' + keys.map(k => '<td>' + esc(fmtRange(tot[k].cats[c[0]].low, tot[k].cats[c[0]].high)) + '</td>').join('') + '</tr>').join('');
    const sum = '<tr class="sum"><th scope="row">Subtotal</th>' + keys.map(k => '<td>' + esc(fmtRange(tot[k].subtotal.low, tot[k].subtotal.high)) + '</td>').join('') + '</tr>' +
        '<tr><th scope="row">Contingency (' + esc(d.trip.contingencyPct) + '%)</th>' + keys.map(k => '<td>' + esc(fmtRange(tot[k].contingency.low, tot[k].contingency.high)) + '</td>').join('') + '</tr>' +
        '<tr class="sum total"><th scope="row">Total</th>' + keys.map(k => '<td data-total="' + k + '">' + esc(fmtRange(tot[k].total.low, tot[k].total.high)) + '</td>').join('') + '</tr>';
    const a = computeActuals(d);
    const ar = CATEGORIES.map(c => { const r = a.cats[c[0]]; return '<tr><th scope="row">' + esc(c[1]) + '</th><td>' + esc(fmtGBP(r.est)) + '</td><td>' + esc(fmtGBP(r.actual)) + (c[0] === 'transport' || c[0] === 'food' ? '' : ' <span class="muted">(' + r.booked + ' of ' + r.count + ' booked)</span>') + '</td><td>' + esc(fmtGBP(r.forecast)) + '</td></tr>'; }).join('');
    const arows = ar +
        '<tr><th scope="row">Contingency</th><td>' + esc(fmtGBP(a.contingency.est)) + '</td><td>' + esc(fmtGBP(a.contingency.actual)) + '</td><td>' + esc(fmtGBP(a.contingency.forecast)) + '</td></tr>' +
        '<tr class="sum total"><th scope="row">Total</th><td data-est-total>' + esc(fmtGBP(a.total.est)) + '</td><td data-actual-total>' + esc(fmtGBP(a.total.actual)) + '</td><td data-forecast-total>' + esc(fmtGBP(a.total.forecast)) + '</td></tr>';
    const unp = tot.plan.unpriced.length ? '<p class="issues">Not priced in My plan: ' + esc(tot.plan.unpriced.filter(l => l.cat === 'flights' || l.cat === 'hotels' || l.cat === 'cruise' || l.cat === 'tickets').map(l => l.label).join('; ') || 'none') + '. These count as zero.</p>' : '';
    const detail = keys.map(k => {
        const x = tot[k];
        const label = k === 'plan' ? 'My plan' : d.packages[k].label;
        return '<details class="more"><summary>' + esc(label) + ' package detail (local currency and GBP)</summary><div class="tablewrap"><table><thead><tr><th scope="col">Item</th><th scope="col">Local currency</th><th scope="col">GBP</th></tr></thead><tbody>' +
            x.lines.map(l => '<tr><th scope="row">' + esc(l.label) + (l.priced ? '' : ' <span class="muted">(no price)</span>') + '</th><td>' + esc(fmtLocalRange(l.lowM, l.highM)) + '</td><td>' + esc(fmtRange(l.low, l.high)) + '</td></tr>').join('') +
            '</tbody></table></div></details>';
    }).join('');
    return '<section class="card"><h2>Budget, Mid and Premium side by side</h2><div class="tablewrap"><table class="cmp"><thead>' + head + '</thead><tbody>' + rows + sum + '</tbody></table></div>' + unp +
        '<p class="muted">Each package column shows what the matching preset would set: one flight option per leg, one hotel option per stop, a cabin, a food level, local transport on and the default tickets (1-day in Tokyo, 2-day in Shanghai and Hong Kong). There is no budget Singapore hotel, so the Budget column uses the Mid Singapore hotel. Presets only set the choices, and extras are never part of a preset. Ranges run from the low to the high figure in the sources. Totals are worked out from unrounded local prices and can differ from the facts report by under \u00a320, because the report rounded each daily figure to whole pounds.</p></section>' +
        '<section class="card"><h2>Estimated versus actual (My plan)</h2><div class="tablewrap"><table class="cmp"><thead><tr><th scope="col">Category</th><th scope="col">Estimate (middle of range)</th><th scope="col">Actual</th><th scope="col">Forecast</th></tr></thead><tbody>' + arows + '</tbody></table></div>' +
        '<p class="muted">Actual adds up items marked booked that have a cost entered, plus the spending figures below. Forecast uses the actual for booked items and the estimate for the rest.</p></section>' +
        '<section class="card"><h2>Package detail</h2>' + detail + '</section>';
}
// ----- mix and match -----
function optRow(name, price, o) { return '<li data-optrow><strong>' + esc(name) + '</strong>: ' + esc(price) + ' ' + verifyLine(o) + '</li>'; }
function optList(rows) { return '<details class="more"><summary>Prices, status and sources for these options</summary><ul class="optlist">' + rows.join('') + '</ul></details>'; }
function fareText(o) { return isNum(o.low) ? fmtRange(o.low, isNum(o.high) ? o.high : o.low) + ' pp' : 'no fare found'; }
// Food for one stop at one level, whole party, in GBP.
function foodLine(d, s, tier) {
    const nights = Math.max(0, Math.floor(Number(s.nights) || 0)), n = partySize(d);
    const fr = (s.food && s.food[tier]) || [0, 0];
    return mkLine(d, 'food', '', { amt: (Number(fr[0]) || 0) * nights * n, cur: s.cur }, { amt: (Number(fr[1]) || 0) * nights * n, cur: s.cur }, s.id, true);
}
function transportLine(d, s) {
    const nights = Math.max(0, Math.floor(Number(s.nights) || 0)), n = partySize(d);
    const m = { amt: (Number(s.transport) || 0) * nights * n, cur: s.cur };
    return mkLine(d, 'transport', '', m, m, s.id, true);
}
function renderMix() {
    const d = appData;
    const presets = TIERS.map(t => btn('preset', t, d.packages[t].label, '', 'Set all choices to ' + d.packages[t].label)).join('');
    const flights = d.flights.map((f, i) => {
        const title = 'Flight ' + (i + 1) + ': ' + f.from + ' to ' + f.to;
        if (f.bundledWith) return '<div class="opt"><p class="calc">' + esc(title) + ': priced inside ' + esc((byId(d.flights, f.bundledWith) || {}).from || 'another flight') + ' (see that leg).</p></div>';
        const opts = d.flightOptions.filter(o => o.legId === f.id);
        const standIn = d.flights.some(x => x.bundledWith === f.id);
        return '<div class="opt"><div class="grid">' + selectHtml('flights', f.id, 'optionId', f.optionId || '', [['', 'None (not included)']].concat(opts.map(o => [o.id, o.cabin + ': ' + o.label + ' (' + fareText(o) + ')'])), title + (standIn ? ' (stand-in return fare, not a quote)' : ''), { cls: 'wide' }) + '</div>' +
            optList(opts.map(o => optRow(o.cabin + ', ' + o.label, fareText(o), o))) + '</div>';
    }).join('');
    const hotels = d.stays.map(s => {
        const opts = d.hotels.filter(h => h.stayId === s.id);
        return '<div class="opt"><div class="grid">' + selectHtml('stays', s.id, 'hotelOptionId', s.hotelOptionId || '', [['', 'None (not included)']].concat(opts.map(o => [o.id, o.tier + ', ' + o.type + ': ' + o.name + ' (' + gbpRange(o) + ' per night)'])), 'Hotel in ' + s.city + ' (' + s.nights + ' nights)', { cls: 'wide' }) + '</div>' + noBudgetNote(opts) +
            optList(opts.map(o => optRow(o.name, gbpRange(o) + ' per night, room for two', o))) + '</div>';
    }).join('');
    const cruise = '<div class="opt"><div class="grid">' + selectHtml('cruise', '', 'optionId', d.cruise.optionId || '', [['', 'None (not included)']].concat(d.cruiseOptions.map(o => { const g = cruiseGbp(d, o); return [o.id, o.cabin + ' (' + (g ? fmtRange(g.low, g.high) : 'no fare') + ' for the party)']; })), 'Cabin, ' + d.cruise.nights + '-night Disney Adventure cruise, two adults sharing, with gratuities', { cls: 'wide' }) + '</div>' +
        '<p class="muted" data-cruise-ref>Reference figures: the high case is 1.5 times the fare plus gratuities, an illustrative planning allowance, not a price. 2026/27 fares; no 2028 sailings are on sale. Edit the sailing date and fares on the Disney cruise tab.</p>' +
        optList(d.cruiseOptions.map(o => { const g = cruiseGbp(d, o); return optRow(o.cabin, g ? fmtRange(g.low, g.high) + ' for ' + partySize(d) + ' (fare plus gratuities, reference)' : 'no fare', o); })) + '</div>';
    const tickets = d.tickets.map(t => {
        const opts = d.ticketOptions.filter(o => o.park === t.park);
        return '<div class="opt"><div class="grid">' + selectHtml('tickets', t.id, 'optionId', t.optionId || '', [['', 'None (not included)']].concat(opts.map(o => [o.id, o.kind + ' (' + (isNum(o.low.amt) ? gbpRange(o) + ' pp' : 'no price found') + ')'])), 'Tickets for ' + t.park + ' (' + t.qty + ')', { cls: 'wide' }) + '</div>' +
            optList(opts.map(o => optRow(o.kind, isNum(o.low.amt) ? gbpRange(o) + ' per person' : 'no price found', o))) + '</div>';
    }).join('');
    const transport = d.stays.map(s => {
        const l = transportLine(d, s);
        return '<div class="opt"><div class="grid">' + selectHtml('stays', s.id, 'transportOn', s.transportOn !== false ? 'yes' : 'no', [['yes', 'Include (' + fmtRange(l.low, l.high) + ')'], ['no', 'None (not included)']], 'Local transport in ' + s.city, { t: 'yn', cls: 'wide' }) + '</div>' +
            optList([optRow('Daily local transport estimate', fmtLocal({ amt: Number(s.transport) || 0, cur: s.cur }) + ' per person per day', { verification: 'indicative', checked: CHECKED, source: s.transportSource })]) + '</div>';
    }).join('');
    const food = d.stays.map(s => {
        const opts = [['none', 'None (not included)']].concat(['budget', 'mid', 'premium'].map(t => { const l = foodLine(d, s, t); return [t, t + ' (' + fmtRange(l.low, l.high) + ')']; }));
        return '<div class="opt"><div class="grid">' + selectHtml('stays', s.id, 'foodTier', s.foodTier || 'mid', opts, 'Food in ' + s.city, { cls: 'wide' }) + '</div>' +
            optList(['budget', 'mid', 'premium'].map(t => { const l = foodLine(d, s, t); return optRow(t, fmtRange(l.low, l.high) + ' for ' + partySize(d) + ' (' + fmtLocalRange(l.lowM, l.highM) + ')', { verification: 'indicative', checked: CHECKED, source: s.foodSource }); })) + '</div>';
    }).join('');
    return '<section class="card"><h2>Mix and match</h2><p class="muted">Pick a preset to set every choice at once, then change any single item. A preset only sets the choices. It does not touch your extras, booking status or entered costs. Choosing None leaves that item out of the total. Prices are for the whole party in GBP, from the 2026/27 figures in the sources.</p>' +
        '<div class="btns" role="group" aria-label="Presets">' + presets + '</div>' +
        '<fieldset class="mixset"><legend>Flights</legend>' + flights + '</fieldset>' +
        '<fieldset class="mixset"><legend>Hotels</legend>' + hotels + '</fieldset>' +
        '<fieldset class="mixset"><legend>Disney cruise</legend>' + cruise + '</fieldset>' +
        '<fieldset class="mixset"><legend>Park tickets</legend>' + tickets + '</fieldset>' +
        '<fieldset class="mixset"><legend>Local transport</legend>' + transport + '</fieldset>' +
        '<fieldset class="mixset"><legend>Food</legend>' + food + '</fieldset></section>';
}
function renderExtras() {
    const d = appData;
    return '<section class="card"><h2>Optional extras</h2><p class="muted">Off by default and added to My plan only when ticked and given an amount. These amounts are your own estimates in GBP for the whole trip. They are not researched prices.</p>' +
        d.extras.map(x => '<div class="opt"><h3>' + esc(x.label) + '</h3>' + checkHtml('extras', x.id, 'enabled', x.enabled, 'Include ' + x.label) +
            '<p>' + esc(x.what) + '</p><p class="muted">' + esc(x.hint) + '</p><p class="calc">' + verifyLine(x) + '</p>' +
            '<div class="grid">' + numHtml('extras', x.id, 'amount', x.amount, 'Your own estimate, not researched (GBP, whole trip)') + '</div>' +
            bookingControls('extras', x) + '</div>').join('') + '</section>';
}
function renderLiveTotal() {
    const d = appData;
    const n = partySize(d);
    const t = computeTotals(d, 'plan');
    const rows = CATEGORIES.map(c => '<tr><th scope="row">' + esc(c[1]) + '</th><td>' + esc(fmtRange(t.cats[c[0]].low, t.cats[c[0]].high)) + '</td></tr>').join('');
    return '<p class="big" data-live-total>' + esc(fmtRange(t.total.low, t.total.high)) + '</p><p class="muted">Total for ' + n + ' ' + (n === 1 ? 'person' : 'people') + ', low to high, including contingency.</p>' +
        '<div class="tablewrap"><table class="cmp"><tbody>' + rows +
        '<tr class="sum"><th scope="row">Subtotal</th><td data-live-subtotal>' + esc(fmtRange(t.subtotal.low, t.subtotal.high)) + '</td></tr>' +
        '<tr><th scope="row">Contingency (' + esc(d.trip.contingencyPct) + '%)</th><td data-live-contingency>' + esc(fmtRange(t.contingency.low, t.contingency.high)) + '</td></tr></tbody></table></div>';
}
function renderBudget() {
    const d = appData;
    const rateInputs = CURRENCIES.filter(c => c !== 'GBP').map(c => numHtml('fx', '', 'rates.' + c, d.fx.rates[c], c + ' per \u00a31', { min: 0 })).join('');
    return '<section class="card"><h2>Your total (My plan)</h2><div id="mix-live" aria-live="polite">' + renderLiveTotal() + '</div>' +
        '<div class="grid">' + numHtml('trip', '', 'contingencyPct', d.trip.contingencyPct, 'Contingency %', { step: 1 }) + '</div></section>' +
        renderMix() + renderExtras() +
        '<div id="budget-live">' + renderBudgetLive() + '</div>' +
        '<section class="card"><h2>Spending</h2><div class="grid">' +
        numHtml('trip', '', 'transportActual', d.trip.transportActual, 'Local transport spent (GBP)') +
        numHtml('trip', '', 'foodActual', d.trip.foodActual, 'Food spent (GBP)') +
        numHtml('trip', '', 'contingencyActual', d.trip.contingencyActual, 'Contingency used (GBP)') + '</div>' +
        '<p class="muted">Leave a spending field blank to use the estimate. Contingency is a planning assumption of 10%, not a sourced figure. Daily food and transport rates are edited per stop below.</p></section>' +
        '<section class="card"><h2>Exchange rates</h2><div class="grid">' + rateInputs + '</div>' +
        '<p class="calc">Rates dated <strong>' + esc(d.fx.date) + '</strong> ' + badge(d.fx.verification || 'unverified') + ' Source: ' + sourceLinks(d.fx.source) + '</p><p class="muted">' + esc(d.fx.note) + ' The original page used about 190 JPY, 9.2 CNY and 10 HKD per \u00a31, which are 9% low, 6% high and 2% low against these rates.</p>' +
        '<div class="grid">' + inputHtml('fx', '', 'date', d.fx.date, 'Rate date', { type: 'date' }) + inputHtml('fx', '', 'source', d.fx.source, 'Rate source URL', { cls: 'wide' }) + '</div></section>' +
        '<section class="card"><h2>Daily costs per person, by stop</h2>' + d.stays.map(s => '<div class="opt"><h3>' + esc(s.city) + ' (' + esc(s.cur) + ')</h3><div class="grid">' +
            numHtml('stays', s.id, 'transport', s.transport, 'Local transport per day') +
            TIERS.map(t => numHtml('stays', s.id, 'food.' + t + '.0', s.food[t][0], 'Food per day, ' + t + ' low') + numHtml('stays', s.id, 'food.' + t + '.1', s.food[t][1], 'Food per day, ' + t + ' high')).join('') + '</div>' +
            '<p class="calc">Sources: ' + sourceLinks(s.transportSource) + ' <span class="muted">(small traveller samples, 2026/27, indicative)</span></p></div>').join('') + '</section>';
}

// ----- checklist -----
function checklistCounts() {
    const items = appData.checklist;
    return { done: items.filter(x => x.done).length, total: items.length };
}
function renderChecklistProgress() {
    const c = checklistCounts();
    const pct = c.total ? Math.round(100 * c.done / c.total) : 0;
    return '<p class="big" id="ck-text">' + c.done + ' of ' + c.total + ' done</p><div class="bar" role="progressbar" aria-label="Checklist progress" aria-valuemin="0" aria-valuemax="' + c.total + '" aria-valuenow="' + c.done + '"><div style="width:' + pct + '%"></div></div>';
}
function renderChecklist() {
    const d = appData;
    return '<section class="card"><h2>Checklist</h2><div id="ck-progress">' + renderChecklistProgress() + '</div></section>' +
        d.checklistGroups.map(g => '<section class="card"><h3>' + esc(g) + '</h3><ul class="ck">' +
            d.checklist.filter(x => x.group === g).map(x => '<li class="' + (x.done ? 'done' : '') + '"><input type="checkbox" id="ck-' + esc(x.id) + '" ' + bindAttrs('checklist', x.id, 'done', 'b') + (x.done ? ' checked' : '') + ' aria-label="Done: ' + esc(x.text) + '">' +
                '<input type="text" class="cktext" ' + bindAttrs('checklist', x.id, 'text', 't') + ' value="' + esc(x.text) + '" aria-label="Edit text: ' + esc(x.text) + '">' + btn('del-check', x.id, 'Remove', 'danger', 'Remove ' + x.text) + '</li>').join('') +
            '</ul><div class="grid"><label class="fld wide"><span>New item in ' + esc(g) + '</span><input type="text" data-newcheck="' + esc(g) + '" placeholder="Type, then press Enter or Add"></label>' + btn('add-check', g, 'Add') + '</div></section>').join('');
}

// ----- facts -----
function renderFacts() {
    const sections = [];
    REFERENCE.facts.forEach(f => { if (sections.indexOf(f.section) < 0) sections.push(f.section); });
    const counts = { verified: 0, indicative: 0, unverified: 0 };
    REFERENCE.facts.forEach(f => { counts[f.status]++; });
    return '<section class="card"><h2>Facts and sources</h2><p>Every fact below was checked on <strong>' + esc(REFERENCE.checked) + '</strong>. ' + esc(REFERENCE.gap2028) + '</p><ul class="legend">' +
        VERIFICATION.map(v => '<li>' + badge(v) + ' ' + esc(REFERENCE.statusKey[v]) + ' (' + counts[v] + ' facts)</li>').join('') + '</ul>' +
        '<p class="issues"><strong>Entry rules assume British passports for both travellers.</strong> Nicola Ross\u2019s nationality is not confirmed (see Open questions in the Overview).</p></section>' +
        sections.map(s => '<section class="card"><h2>' + esc(s) + '</h2>' + REFERENCE.facts.filter(f => f.section === s).map(f =>
            '<article class="fact" id="fact-' + esc(f.id) + '"><h3>' + esc(f.title) + ' ' + badge(f.status) + '</h3><p>' + esc(f.value) + '</p>' + (f.note ? '<p class="muted">' + esc(f.note) + '</p>' : '') +
            '<p class="vline"><span class="muted">Checked ' + esc(f.checked) + '.</span> Source: ' + sourceLinks(f.source) + '</p></article>').join('') + '</section>').join('') +
        '<section class="card"><h2>Could not be verified</h2><ul>' + REFERENCE.unverified.map(u => '<li>' + esc(u) + '</li>').join('') + '</ul></section>';
}

// ----- backup -----
function renderData() {
    let snap = '';
    try { snap = localStorage.getItem(BACKUP_KEY) ? 'A snapshot of earlier data exists.' : 'No snapshot yet.'; } catch (e) { snap = ''; }
    return '<section class="card"><h2>Backup and restore</h2><p>Everything is stored in this browser (localStorage key <code>' + STORAGE_KEY + '</code>, schema version ' + SCHEMA_VERSION + '). Export a JSON file to keep a copy or move to another device.</p>' +
        '<div class="btns">' + btn('export', '', 'Export all data (JSON)') + '<label class="btn filebtn">Import from file<input type="file" id="import-file" accept="application/json,.json"></label></div>' +
        '<p id="data-msg" class="msg" role="status" aria-live="polite"></p></section>' +
        '<section class="card"><h2>Snapshots and reset</h2><p>' + esc(snap) + ' A snapshot is saved automatically before an import, a reset or an upgrade of the data format.</p><div class="btns">' + btn('restore', '', 'Restore snapshot') + btn('reset', '', 'Reset to the starting data', 'danger') + '</div></section>' +
        '<section class="card"><h2>Storage</h2><p>' + (storageOk ? 'Saving works.' : '<strong>Browser storage is blocked or full. Changes will be lost when you close the page. Export a file now.</strong>') + (appData.savedAt ? ' Last saved ' + esc(appData.savedAt) + '.' : '') + '</p></section>';
}

// ----- all panels -----
const RENDERERS = { overview: renderOverview, flights: renderFlights, hotels: renderHotels, cruise: renderCruise, tickets: renderTickets, itinerary: renderItinerary, budget: renderBudget, checklist: renderChecklist, facts: renderFacts, data: renderData };
function renderAll() {
    renderHeader();
    TABS.forEach(t => {
        const p = document.getElementById('panel-' + t[0]);
        p.innerHTML = RENDERERS[t[0]]();
        p.hidden = t[0] !== activeTab;
    });
    const note = document.getElementById('notice');
    note.hidden = !loadNotice;
    note.textContent = loadNotice;
    renderCountdown();
    document.body.setAttribute('data-ready', '1');
}
// Update only the parts that depend on typed values, so focus stays where it is.
function liveRefresh() {
    const set = (id, html) => { const e = document.getElementById(id); if (e) e.innerHTML = html; };
    set('headline', renderHeadline());
    set('checks', renderChecks());
    set('budget-live', renderBudgetLive());
    set('mix-live', renderLiveTotal());
    set('ck-progress', renderChecklistProgress());
    set('night-summary', esc(nightSummary()));
    stayDates(appData).forEach(x => document.querySelectorAll('[data-stay-dates="' + x.stay.id + '"]').forEach(e => { e.textContent = fmtDate(x.checkIn, false) + ' to ' + fmtDate(x.checkOut, false); }));
    renderCountdown();
}
