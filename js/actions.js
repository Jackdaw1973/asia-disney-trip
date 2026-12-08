// Event handling. One delegated listener per event type; inputs carry data-c / data-id / data-f / data-t (see render.js).
let renderTimer = null;

function setPath(obj, path, val) {
    const parts = path.split('.');
    let o = obj;
    for (let i = 0; i < parts.length - 1; i++) {
        if (o[parts[i]] === null || typeof o[parts[i]] !== 'object') o[parts[i]] = {};
        o = o[parts[i]];
    }
    o[parts[parts.length - 1]] = val;
}
function targetFor(c, id) {
    if (c === 'trip' || c === 'fx' || c === 'cruise') return appData[c];
    const arr = appData[c];
    return Array.isArray(arr) ? byId(arr, id) : null;
}
// Convert the control's text to a stored value. Returns undefined when the input should be ignored.
function parseValue(t, el) {
    if (t === 'b') return el.checked;
    if (t === 'yn') return el.value === 'yes';
    const v = el.value;
    if (t === 'n') { if (v === '') return null; const x = Number(v); return isFinite(x) && x >= 0 ? x : undefined; }
    if (t === 'i') { if (v === '') return 0; const x = Math.floor(Number(v)); return isFinite(x) && x >= 0 ? x : undefined; }
    if (t === 'd') return isDate(v) ? v : undefined;
    if (t === 'tm') return v === '' || isTime(v) ? v : undefined;
    return v;
}
// Apply one edit. Returns true if the data changed.
function setField(c, id, f, value) {
    const target = targetFor(c, id);
    if (!target) return false;
    const old = getPath(target, f);
    if (old === value) return false;
    if (c === 'fx' && f.indexOf('rates.') === 0 && !(value > 0)) return false;
    if (c === 'trip' && f === 'rooms' && value < 1) return false;
    if ((f === 'depTz' || f === 'arrTz') && !validTz(value)) { flashMessage('"' + value + '" is not a time zone name. Use a name such as Europe/London or Asia/Tokyo.'); return false; }
    if (c === 'flights' && f === 'depDate' && appData.flights[0] && appData.flights[0].id === id && isDate(old) && isDate(value)) {
        shiftTrip(appData, diffDays(old, value));
        return true;
    }
    setPath(target, f, value);
    return true;
}
function flashMessage(text) {
    const e = document.getElementById('flash');
    if (e) { e.textContent = text; e.hidden = !text; }
}
function onEdit(e) {
    const el = e.target;
    if (!el || !el.dataset || !el.dataset.c) return false;
    const v = parseValue(el.dataset.t, el);
    if (v === undefined) return false;
    flashMessage('');
    // A half-typed date must not move the whole trip, so the first flight's date is applied on "change" only.
    if (e.type === 'input' && el.dataset.f === 'depDate' && appData.flights[0] && appData.flights[0].id === el.dataset.id) return false;
    if (setField(el.dataset.c, el.dataset.id, el.dataset.f, v)) { saveData(); liveRefresh(); return true; }
    return false;
}
function focusKey(el) {
    if (!el || !el.dataset) return null;
    if (el.dataset.c) return { c: el.dataset.c, id: el.dataset.id, f: el.dataset.f, panel: panelOf(el) };
    if (el.dataset.a) return { a: el.dataset.a, id: el.dataset.id, panel: panelOf(el) };
    if (el.dataset.tab) return { tab: el.dataset.tab };
    if (el.dataset.newcheck !== undefined) return { newcheck: el.dataset.newcheck };
    if (el.id) return { elid: el.id };
    return null;
}
function panelOf(el) { const p = el.closest ? el.closest('[role="tabpanel"]') : null; return p ? p.id : ''; }
function findByKey(k) {
    const all = document.querySelectorAll('input, select, textarea, button');
    for (let i = 0; i < all.length; i++) {
        const d = all[i].dataset;
        if (k.c && d.c === k.c && d.id === k.id && d.f === k.f && (!k.panel || panelOf(all[i]) === k.panel)) return all[i];
        if (k.a && d.a === k.a && d.id === k.id && (!k.panel || panelOf(all[i]) === k.panel)) return all[i];
        if (k.tab && d.tab === k.tab) return all[i];
        if (k.newcheck !== undefined && d.newcheck === k.newcheck) return all[i];
        if (k.elid && all[i].id === k.elid) return all[i];
    }
    return null;
}
// Re-render after the browser has settled focus, then put focus back on the same control.
function scheduleRender() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(() => { rerenderKeepFocus(); }, 0);
}
function rerenderKeepFocus() {
    const k = focusKey(document.activeElement);
    const pos = document.activeElement && typeof document.activeElement.selectionStart === 'number' ? [document.activeElement.selectionStart, document.activeElement.selectionEnd] : null;
    renderAll();
    if (k) {
        const el = findByKey(k);
        if (el) { el.focus(); if (pos && el.setSelectionRange) { try { el.setSelectionRange(pos[0], pos[1]); } catch (x) { /* not a text control */ } } }
    }
}
function showTab(name, focus) {
    if (!RENDERERS[name]) name = 'overview';
    activeTab = name;
    document.querySelectorAll('.tab').forEach(t => { const on = t.dataset.tab === name; t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1; });
    TABS.forEach(t => { document.getElementById('panel-' + t[0]).hidden = t[0] !== name; });
    try { history.replaceState(null, '', '#' + name); } catch (e) { /* file:// in some browsers */ }
    if (focus) { const b = document.getElementById('tab-' + name); if (b) b.focus(); }
}
function msg(text, ok) {
    const e = document.getElementById('data-msg');
    if (e) { e.textContent = text; e.className = 'msg ' + (ok ? 'okmsg' : 'badmsg'); }
}
function downloadExport() {
    const blob = new Blob([exportJSON()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'asia-disney-planner-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function moveStay(id, dir) {
    const a = appData.stays, i = a.findIndex(s => s.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= a.length) return;
    const t = a[i]; a[i] = a[j]; a[j] = t;
}
function removeFrom(c, id) { appData[c] = appData[c].filter(x => x.id !== id); }
function blankMoney(cur) { return { amt: null, cur: cur || 'GBP' }; }
function addCheckItem(group, text) {
    text = (text || '').trim();
    if (!text) return false;
    appData.checklist.push({ id: uid('ck'), group: group, text: text, done: false });
    return true;
}
const ACTIONS = {
    'preset': tier => { if (TIERS.indexOf(tier) >= 0) applyPreset(appData, tier); },
    'add-traveller': () => appData.travellers.push({ id: uid('t'), name: 'Traveller ' + (appData.travellers.length + 1), passport: 'Not confirmed' }),
    'del-traveller': id => { if (appData.travellers.length > 1) removeFrom('travellers', id); },
    'add-stay': () => appData.stays.push({ id: uid('st'), foodTier: 'mid', transportOn: true, city: 'New stop', country: '', cur: 'GBP', nights: 2, shipNights: 0, hotelOptionId: null, booking: 'idea', actual: null, notes: '', transport: 0, transportSource: 'n/a', food: { budget: [0, 0], mid: [0, 0], premium: [0, 0] }, foodSource: 'n/a' }),
    'del-stay': id => { removeFrom('stays', id); appData.hotels = appData.hotels.filter(h => h.stayId !== id); },
    'up-stay': id => moveStay(id, -1),
    'down-stay': id => moveStay(id, 1),
    'add-flight': () => { const last = appData.flights[appData.flights.length - 1]; appData.flights.push({ id: uid('fl'), from: '', to: '', depDate: last ? last.arrDate : '', depTime: '09:00', depTz: last ? last.arrTz : 'UTC', arrDate: last ? last.arrDate : '', arrTime: '12:00', arrTz: last ? last.arrTz : 'UTC', airline: '', flightNo: '', optionId: null, booking: 'idea', actual: null, bundledWith: null, notes: '' }); },
    'del-flight': id => { if (appData.flights.length > 1 || appData.flights[0].id !== id) { removeFrom('flights', id); appData.flightOptions = appData.flightOptions.filter(o => o.legId !== id); } },
    'add-flightopt': id => appData.flightOptions.push({ id: uid('fo'), legId: id, cabin: 'economy', label: 'New fare option', low: null, high: null, note: '', source: 'n/a', checked: new Date().toISOString().slice(0, 10), verification: 'unverified' }),
    'del-flightopt': id => { removeFrom('flightOptions', id); appData.flights.forEach(f => { if (f.optionId === id) f.optionId = null; }); },
    'add-hotel': id => appData.hotels.push({ id: uid('ho'), stayId: id, name: 'New hotel', type: 'off-site', tier: 'mid', low: blankMoney((byId(appData.stays, id) || {}).cur), high: blankMoney((byId(appData.stays, id) || {}).cur), note: '', source: 'n/a', checked: new Date().toISOString().slice(0, 10), verification: 'unverified' }),
    'del-hotel': id => { removeFrom('hotels', id); appData.stays.forEach(s => { if (s.hotelOptionId === id) s.hotelOptionId = null; }); },
    'add-ticket': () => { const o = appData.ticketOptions[0]; appData.tickets.push({ id: uid('tk'), park: o ? o.park : '', optionId: o ? o.id : null, date: tripStart(appData), qty: partySize(appData), booking: 'idea', actual: null, notes: '' }); },
    'del-ticket': id => removeFrom('tickets', id),
    'add-ticketopt': () => appData.ticketOptions.push({ id: uid('to'), park: 'New park', kind: '1-day', low: blankMoney('JPY'), high: blankMoney('JPY'), note: '', source: 'n/a', checked: new Date().toISOString().slice(0, 10), verification: 'unverified' }),
    'del-ticketopt': id => { removeFrom('ticketOptions', id); appData.tickets.forEach(t => { if (t.optionId === id) t.optionId = null; }); },
    'add-day': () => { const l = appData.itinerary[appData.itinerary.length - 1]; appData.itinerary.push({ id: uid('it'), date: l && isDate(l.date) ? addDays(l.date, 1) : tripStart(appData), city: '', type: '', overnight: '', title: 'New day', desc: '', notes: '' }); },
    'del-day': id => removeFrom('itinerary', id),
    'del-check': id => removeFrom('checklist', id),
    'add-question': () => appData.openQuestions.push({ id: uid('q'), text: 'New question', answer: '', resolved: false })
};
function onClick(e) {
    const tab = e.target.closest('[data-tab]');
    if (tab) { showTab(tab.dataset.tab, false); return; }
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a, id = b.dataset.id;
    if (a === 'export') { downloadExport(); msg('Export started. Check your downloads.', true); return; }
    if (a === 'reset') { if (window.confirm('Replace all your data with the starting data? A snapshot of the current data is kept.')) { resetData(); loadNotice = ''; renderAll(); msg('Reset done.', true); } return; }
    if (a === 'restore') { const r = restoreSnapshot(); renderAll(); msg(r.message, r.ok); return; }
    if (a === 'add-check') {
        const input = Array.from(document.querySelectorAll('[data-newcheck]')).find(x => x.dataset.newcheck === id);
        if (input && addCheckItem(id, input.value)) { saveData(); rerenderKeepFocus(); }
        return;
    }
    if (/^del-/.test(a) && a !== 'del-check' && !window.confirm('Remove this? Its notes and costs are removed with it. Export first if unsure.')) return;
    if (ACTIONS[a]) { ACTIONS[a](id); saveData(); rerenderKeepFocus(); }
}
function onKeydown(e) {
    const t = e.target;
    if (t && t.classList && t.classList.contains('tab')) {
        const i = TABS.findIndex(x => x[0] === t.dataset.tab);
        let j = -1;
        if (e.key === 'ArrowRight') j = (i + 1) % TABS.length;
        else if (e.key === 'ArrowLeft') j = (i + TABS.length - 1) % TABS.length;
        else if (e.key === 'Home') j = 0;
        else if (e.key === 'End') j = TABS.length - 1;
        if (j >= 0) { e.preventDefault(); showTab(TABS[j][0], true); }
        return;
    }
    if (e.key === 'Enter' && t && t.dataset && t.dataset.newcheck !== undefined) { e.preventDefault(); if (addCheckItem(t.dataset.newcheck, t.value)) { saveData(); rerenderKeepFocus(); } }
}
function onFileChosen(e) {
    const el = e.target;
    if (!el || el.id !== 'import-file' || !el.files || !el.files[0]) return;
    const reader = new FileReader();
    reader.onload = () => {
        if (!window.confirm('Replace all current data with this file? A snapshot of the current data is kept.')) { el.value = ''; return; }
        const r = importData(String(reader.result));
        if (r.ok) { loadNotice = ''; renderAll(); }
        msg(r.message, r.ok);
    };
    reader.readAsText(el.files[0]);
}
function initApp() {
    loadData();
    const h = (location.hash || '').replace('#', '');
    if (RENDERERS[h]) activeTab = h;
    renderAll();
    document.addEventListener('input', e => { onEdit(e); });
    document.addEventListener('change', e => { if (e.target && e.target.id === 'import-file') { onFileChosen(e); return; } if (e.target && e.target.dataset && e.target.dataset.c) { onEdit(e); scheduleRender(); } });
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKeydown);
    window.addEventListener('hashchange', () => { const n = (location.hash || '').replace('#', ''); if (RENDERERS[n] && n !== activeTab) showTab(n, false); });
    setInterval(renderCountdown, 1000);
}
// "Update available" bar. A new worker waits until the user taps Reload, which posts SKIP_WAITING.
// The page reloads once, on the controllerchange that follows that tap (never on the first-visit claim).
let updateRequested = false, reloadingForUpdate = false;
function reloadForUpdate() {
    if (reloadingForUpdate) return;
    reloadingForUpdate = true;
    location.reload();
}
function applyUpdate(reg) {
    updateRequested = true;
    const w = reg && reg.waiting;
    // No waiting worker (another tab already applied it): reload to pick up the active one.
    if (!w) { reloadForUpdate(); return; }
    // A worker that turns redundant never takes over, so reload instead of waiting for controllerchange.
    w.addEventListener('statechange', () => { if (w.state === 'redundant') reloadForUpdate(); });
    w.postMessage({ type: 'SKIP_WAITING' });
}
function showUpdateBar(reg) {
    if (document.getElementById('update-bar')) return;
    const bar = document.createElement('div');
    bar.id = 'update-bar';
    bar.className = 'update-bar';
    bar.setAttribute('role', 'status');
    bar.innerHTML = '<span>Update available.</span><button type="button">Reload</button>';
    bar.querySelector('button').addEventListener('click', () => applyUpdate(reg));
    document.body.appendChild(bar);
}
window.showUpdateBar = showUpdateBar;
// Show the bar only for a worker that is waiting while another worker controls this page.
function watchServiceWorker(reg) {
    if (reg.waiting && navigator.serviceWorker.controller) showUpdateBar(reg);
    reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        if (!w) return;
        w.addEventListener('statechange', () => {
            if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdateBar(reg);
        });
    });
}
// Not under file:// (service workers need http or https), so the file:// copy has no offline mode and no errors.
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (updateRequested) reloadForUpdate();
    });
    navigator.serviceWorker.register('sw.js').then(watchServiceWorker).catch(e => {
        console.warn('Service worker registration failed; offline mode unavailable', e);
        loadNotice = 'Offline mode is unavailable: the service worker could not be registered.';
        const note = document.getElementById('notice');
        if (note) { note.hidden = false; note.textContent = loadNotice; }
    });
}
