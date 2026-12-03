'use strict';

/* ================= Basics ================= */
const MAX_CLIENTS = 20;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const app = $('#app');

/* Mobile fit: stop dictated text from widening boxes off-screen */
(function injectFitCss() {
  if (document.getElementById('cf-fit-css')) return;
  const st = document.createElement('style'); st.id = 'cf-fit-css';
  st.textContent = `
    html, body { max-width: 100%; overflow-x: hidden; }
    #app, #app .card, #app .gstep, #app .sect, #app .shead, #app .padd,
    #app .fixlast, #app .fixlast > span, #app section, #app div { min-width: 0; }
    #app input:not([type="checkbox"]):not([type="radio"]):not([type="file"]),
    #app textarea, #app select {
      max-width: 100%; box-sizing: border-box; min-width: 0;
      font-size: max(16px, 1em); /* stops iOS zooming the page on focus */
    }
    #app textarea { overflow-wrap: anywhere; word-break: break-word; resize: vertical; }
    #app .padd input { flex: 1 1 0; }
    #app .fixlast { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; max-width: 100%; }
    #app .fixlast > span { flex: 1 1 12rem; overflow-wrap: anywhere; word-break: break-word; }
    #app textarea[data-single], #app #g-in { resize: none; overflow: hidden; }
    #app .orb:not(.on) { animation: cfOrbPulse 1.8s ease-out infinite; box-shadow: 0 0 0 0 var(--accent, #f5a524), 0 0 22px 4px var(--accent, #f5a524); }
    #app .orb.on { animation: none; }
    @keyframes cfOrbPulse { 0% { box-shadow: 0 0 0 0 var(--accent, #f5a524), 0 0 22px 4px var(--accent, #f5a524); } 70% { box-shadow: 0 0 0 22px transparent, 0 0 22px 4px var(--accent, #f5a524); } 100% { box-shadow: 0 0 0 0 transparent, 0 0 22px 4px var(--accent, #f5a524); } }
    @media (prefers-reduced-motion: reduce) { #app .orb:not(.on) { animation: none; } }
    #app .orb-cue { text-align: center; font-weight: 700; font-size: 1.05rem; margin: .4rem 0 .8rem; color: var(--accent, #f5a524); }
    #app .orb-cue .t-on { display: none; }
    #app .orb.on ~ .orb-cue .t-off { display: none; }
    #app .orb.on ~ .orb-cue .t-on { display: inline; }
    #listening {
      max-width: calc(100vw - 1.5rem); box-sizing: border-box;
      white-space: normal; overflow-wrap: anywhere; word-break: break-word;
      display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
    }
  `;
  document.head.appendChild(st);
})();
function applyTheme(theme = localStorage.getItem('cf_theme') || 'dark') {
  const selected = theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = selected;
  document.documentElement.style.colorScheme = selected;
  const meta = $('meta[name="theme-color"]'); if (meta) meta.content = selected === 'light' ? '#f3efe5' : '#08090f';
  return selected;
}
applyTheme();

const HEAD_FIELDS = [
  ['present', 'Present', 'Who was there'],
  ['purpose', 'Purpose', 'e.g. first home visit'],
  ['childSighted', 'Child sighted', 'Yes or No'],
];
const SECTIONS = [
  ['general', 'General'],
  ['attachmentParenting', 'Attachment/Parenting'],
  ['safetyWellbeing', 'Safety/Wellbeing'],
  ['cfp', 'CFP'],
  ['services', 'Services'],
  ['plan', 'Plan'],
];
const FIELD_KEYS = [...HEAD_FIELDS.map(f => f[0]), ...SECTIONS.map(f => f[0])];
const CHIP_LABELS = { present: 'Present', purpose: 'Purpose', childSighted: 'Sighted', general: 'General', attachmentParenting: 'Attachment', safetyWellbeing: 'Safety', cfp: 'CFP', services: 'Services', plan: 'Plan' };
const LEGACY_KEYS = ['presentingNeed', 'korero', 'strengths', 'actions', 'culturalConsiderations', 'followUp'];
function completion(rec) {
  const has = k => (k === 'general' && !('general' in rec))
    ? LEGACY_KEYS.some(x => String(rec[x] || '').trim()) : String(rec[k] || '').trim() !== '';
  return { done: FIELD_KEYS.filter(has).length, total: FIELD_KEYS.length };
}
const pill = rec => { const { done, total } = completion(rec); return done === total ? '<span class="pill ok">Complete</span>' : `<span class="pill warn">${done}/${total}</span>`; };
const initials = name => (name || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const ICON_CHECK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m9.5 17.3-4.8-4.8 1.4-1.4 3.4 3.4 8.4-8.4 1.4 1.4-9.8 9.8Z"/></svg>';

const fmtDT = ms => new Date(ms).toLocaleString('en-NZ', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const toLocalInput = ms => new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const appendText = (a, b) => {
  a = a || ''; b = (b || '').trim();
  if (!a.trim()) return b;
  return a.endsWith('\n') ? a + b : a.replace(/\s+$/, '') + ' ' + b;
};
const splitNames = str => { const out = []; for (const x of String(str || '').split(',').map(v => v.trim()).filter(Boolean)) if (!out.some(o => o.toLowerCase() === x.toLowerCase())) out.push(x); return out; };
const toDateInput = ms => new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const fmtD = ms => new Date(ms).toLocaleDateString('en-NZ', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
/* Cue each time a bullet is created */
let cueCtx, cueTimer;
function bulletCue(ta, added) {
  ta.classList.remove('bullet-flash'); void ta.offsetWidth; ta.classList.add('bullet-flash');
  ta.scrollTop = ta.scrollHeight;
  const total = ta.value.split('\n').filter(l => l.trim()).length;
  let el = $('#bulletcue');
  if (!el) { el = document.createElement('div'); el.id = 'bulletcue'; el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
  el.textContent = `• Bullet ${total}`;
  el.classList.add('show'); clearTimeout(cueTimer);
  cueTimer = setTimeout(() => el.classList.remove('show'), 1300);
  if (navigator.vibrate) navigator.vibrate(added > 1 ? [18, 40, 18] : 18);
  if (localStorage.getItem('cf_bullet_sound') === '0') return;
  try {
    cueCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (cueCtx.state === 'suspended') cueCtx.resume();
    const o = cueCtx.createOscillator(), g = cueCtx.createGain(), t = cueCtx.currentTime;
    o.type = 'sine'; o.frequency.setValueAtTime(1100, t); o.frequency.exponentialRampToValueAtTime(1500, t + 0.06);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g); g.connect(cueCtx.destination); o.start(t); o.stop(t + 0.14);
  } catch { /* ignore */ }
}
let lastDictation = null;
function showLastHeard(ta, raw) {
  lastDictation = { raw, ta, targetId: ta.id || '' };
  const bar = $('#fixlast');
  if (!bar) return;
  bar.hidden = !raw;
  const txt = $('#fixlastText');
  if (txt) txt.textContent = raw && raw.length > 120 ? '…' + raw.slice(-120) : raw;
}
function insertAtCursor(el, word) {
  if (!el) return;
  const val = el.value || '';
  const start = typeof el.selectionStart === 'number' ? el.selectionStart : val.length;
  const end = typeof el.selectionEnd === 'number' ? el.selectionEnd : val.length;
  const before = val.slice(0, start), after = val.slice(end);
  const needSpaceBefore = before.length > 0 && !/[\s\n(\["'“]$/.test(before);
  const needSpaceAfter = after.length > 0 && !/^[\s\n.,;:!?)\]"'”]/.test(after);
  const ins = (needSpaceBefore ? ' ' : '') + word + (needSpaceAfter ? ' ' : '');
  el.value = before + ins + after;
  const pos = before.length + ins.length;
  try { el.setSelectionRange(pos, pos); } catch { /* ignore */ }
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.focus();
}
const BULLET_MARK_RE = /^\s*[•\-*–]\s*/;
const unbullet = text => String(text || '').split(/\r?\n/).map(l => l.replace(BULLET_MARK_RE, '').trimEnd()).join('\n');
const bulletise = text => String(text || '').split(/\r?\n/).map(l => { const b = l.replace(BULLET_MARK_RE, '').trimEnd(); return b ? '• ' + b : ''; }).join('\n');
function addSpoken(ta, text) {
  const t = (text || '').trim(); if (!t) return;
  const notify = () => ta.dispatchEvent(new Event('input', { bubbles: true }));
  const polish = localStorage.getItem('cf_polish') !== '0';
  if (ta.tagName !== 'TEXTAREA' || ta.dataset.single) {
    const cleaned = polish ? professionalise(t, !ta.value.trim()) : applyMaoriAndCustom(t, !ta.value.trim());
    ta.value = ta.value.trim() ? appendText(ta.value, cleaned) : cleaned;
    showLastHeard(ta, t);
    notify(); return;
  }
  let added = 0;
  for (const part of t.split(BULLET_RE)) {
    for (const sent of part.replace(/([.!?])\s+/g, '$1\u0001').split('\u0001')) {
      for (let p of breakLong(sent.trim())) {
        p = p.replace(/\b(?:um+|uh+|erm)\b[,]?\s*/gi, '').replace(/^[,;:\s]+|[.!?,;:\s]+$/g, '').trim();
        if (p.length < 2) continue;
        p = polish ? professionalise(p) : applyMaoriAndCustom(p, true);
        ta.value = ta.value.trim() ? ta.value.replace(/\s+$/, '') + '\n' + p : p;
        added++;
      }
    }
  }
  showLastHeard(ta, t);
  if (added) bulletCue(ta, added);
  notify();
}

const ICON_MIC = '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2Z"/></svg>';
const ICON_BACK = '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m14.7 5.3-1.4-1.4L5.2 12l8.1 8.1 1.4-1.4L8 12l6.7-6.7Z"/></svg>';
const ICON_TRASH = '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12ZM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4Z"/></svg>';
const micBtn = (target, label) => `<button type="button" class="mic" data-for="${target}" aria-label="${esc(label)}">${ICON_MIC}</button>`;

let toastTimer;
function toast(msg, action) {
  const t = $('#toast'); t.textContent = msg; t.style.pointerEvents = '';
  if (action) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = action.label;
    b.onclick = () => { action.fn(); t.classList.remove('show'); };
    t.append(' ', b); t.style.pointerEvents = 'auto';
  }
  t.classList.add('show'); clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), action ? 9000 : 4000);
}

/* ================= Storage (IndexedDB, on this device only) ================= */
let H;
const dbReady = new Promise((res, rej) => {
  const rq = indexedDB.open('caseflow', 2);
  rq.onupgradeneeded = () => {
    const db = rq.result;
    if (!db.objectStoreNames.contains('clients')) db.createObjectStore('clients', { keyPath: 'id', autoIncrement: true });
    if (!db.objectStoreNames.contains('notes')) db.createObjectStore('notes', { keyPath: 'id', autoIncrement: true }).createIndex('clientId', 'clientId');
    if (!db.objectStoreNames.contains('reminders')) db.createObjectStore('reminders', { keyPath: 'id', autoIncrement: true });
    if (!db.objectStoreNames.contains('assets')) db.createObjectStore('assets', { keyPath: 'key' });
  };
  rq.onsuccess = () => { H = rq.result; res(); };
  rq.onerror = () => rej(rq.error);
});
const st = (n, m = 'readonly') => H.transaction(n, m).objectStore(n);
const wrap = rq => new Promise((res, rej) => { rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); });
const ASSETS = {
  get: key => H ? wrap(st('assets').get(key)).then(r => r?.value ?? null).catch(() => null) : Promise.resolve(null),
  put: (key, value) => H ? wrap(st('assets', 'readwrite').put({ key, value })) : Promise.resolve(),
  del: key => H ? wrap(st('assets', 'readwrite').delete(key)) : Promise.resolve(),
};
const DB = {
  all: n => wrap(st(n).getAll()),
  get: (n, id) => wrap(st(n).get(id)),
  put: (n, o) => {
    const rec = { ...o, syncId: o.syncId || crypto.randomUUID(), _syncUpdatedAt: cloudApplying ? (o._syncUpdatedAt || Date.now()) : Date.now() };
    return wrap(st(n, 'readwrite').put(rec)).then(id => { scheduleCloudSync(); return id; });
  },
  del: async (n, id) => {
    const rec = await wrap(st(n).get(id));
    if (rec?.syncId) {
      const deleted = JSON.parse(localStorage.getItem('cf_cloud_deleted') || '{}');
      deleted[`${n}:${rec.syncId}`] = Date.now(); localStorage.setItem('cf_cloud_deleted', JSON.stringify(deleted));
    }
    await wrap(st(n, 'readwrite').delete(id)); scheduleCloudSync();
  },
  clear: n => wrap(st(n, 'readwrite').clear()),
  notesFor: id => wrap(st('notes').index('clientId').getAll(id)),
};

/* Note identity: a note is uniquely keyed by (clientId, visitDate).
   putNote() enforces that, so a misbehaving caller can never create a
   second row for the same visit — it updates the existing row instead. */
const noteKeyOf = rec => `${rec.clientId}|${rec.visitDate || toDateInput(rec.dateTime || Date.now())}`;
async function findExistingNote(rec) {
  if (rec.id != null) return await DB.get('notes', rec.id);
  const k = noteKeyOf(rec);
  const matches = (await DB.notesFor(rec.clientId)).filter(x => noteKeyOf(x) === k);
  if (!matches.length) return null;
  // Prefer the most complete; tie-break by most recently updated.
  matches.sort((a, b) => (completion(b).done - completion(a).done) || (Number(b._syncUpdatedAt || 0) - Number(a._syncUpdatedAt || 0)));
  return matches[0];
}
async function putNote(rec) {
  const existing = await findExistingNote(rec);
  const merged = existing
    ? { ...existing, ...rec, id: existing.id, syncId: existing.syncId || rec.syncId || crypto.randomUUID() }
    : rec;
  const id = await DB.put('notes', merged);
  return { id, rec: { ...merged, id } };
}
/* Collapse duplicate notes that share (clientId, visitDate). Runs at startup
   and is idempotent. Keeps the most complete / most recently updated row,
   re-points plan reminders to it, and tombstones the rest. */
async function sweepDuplicateNotes() {
  const byKey = new Map();
  for (const n of await DB.all('notes')) {
    const k = noteKeyOf(n);
    (byKey.get(k) || byKey.set(k, []).get(k)).push(n);
  }
  const deleted = JSON.parse(localStorage.getItem('cf_cloud_deleted') || '{}');
  let removed = 0;
  for (const [k, group] of byKey) {
    if (group.length < 2) continue;
    group.sort((a, b) => (completion(b).done - completion(a).done) || (Number(b._syncUpdatedAt || 0) - Number(a._syncUpdatedAt || 0)));
    const keep = group[0];
    for (const lose of group.slice(1)) {
      // Re-point reminders that referenced the loser.
      for (const r of await DB.all('reminders')) {
        if (r.noteId === lose.id) { r.noteId = keep.id; await DB.put('reminders', r); }
      }
      if (lose.syncId) deleted[`notes:${lose.syncId}`] = Date.now();
      await wrap(st('notes', 'readwrite').delete(lose.id));
      removed++;
    }
  }
  if (removed) { localStorage.setItem('cf_cloud_deleted', JSON.stringify(deleted)); scheduleCloudSync(); }
}

/* ================= Optional Supabase cloud sync ================= */
const CLOUD_TABLES = ['clients', 'notes', 'reminders'];
let cloud = null, cloudUser = null, cloudSyncing = null, cloudTimer = null, cloudApplying = false;
const cloudConfigured = () => !!(window.CASEFLOW_SUPABASE?.url && window.CASEFLOW_SUPABASE?.anonKey && window.supabase?.createClient);
function scheduleCloudSync() {
  if (!cloudUser || cloudApplying || !navigator.onLine) return;
  clearTimeout(cloudTimer); cloudTimer = setTimeout(() => syncCloud({ quiet: true }).catch(() => {}), 1800);
}
function mergeRecords(a, b) {
  const out = new Map();
  for (const item of [...(a || []), ...(b || [])]) {
    if (!item) continue;
    if (!item.syncId) item.syncId = crypto.randomUUID();
    if (!item._syncUpdatedAt) item._syncUpdatedAt = Date.now();
    const prev = out.get(item.syncId);
    if (!prev || Number(item._syncUpdatedAt || 0) >= Number(prev._syncUpdatedAt || 0)) out.set(item.syncId, item);
  }
  return [...out.values()];
}
async function syncCloud({ quiet = false } = {}) {
  if (!cloud || !cloudUser || !navigator.onLine) { if (!quiet) toast('Sign in and connect to the internet to sync.'); return false; }
  if (cloudSyncing) return cloudSyncing;
  cloudSyncing = (async () => {
    cloudApplying = true;
    try {
      const local = {};
      for (const table of CLOUD_TABLES) {
        local[table] = await DB.all(table);
        for (const rec of local[table]) {
          if (!rec.syncId || !rec._syncUpdatedAt) {
            rec.syncId ||= crypto.randomUUID(); rec._syncUpdatedAt ||= Date.now();
            await wrap(st(table, 'readwrite').put(rec));
          }
        }
      }
      const clientsByLocalId = new Map(local.clients.map(c => [String(c.id), c.syncId]));
      for (const table of ['notes', 'reminders']) for (const rec of local[table]) {
        const clientSyncId = clientsByLocalId.get(String(rec.clientId));
        if (clientSyncId) rec.clientSyncId = clientSyncId;
      }
      const deletedLocal = JSON.parse(localStorage.getItem('cf_cloud_deleted') || '{}');
      const { data: remoteRow, error: readError } = await cloud.from('caseflow_cloud').select('payload').eq('user_id', cloudUser.id).maybeSingle();
      if (readError) throw readError;
      const remote = remoteRow?.payload || {};
      const deleted = { ...(remote.deleted || {}) };
      for (const [key, time] of Object.entries(deletedLocal)) deleted[key] = Math.max(Number(deleted[key] || 0), Number(time));
      const records = {};
      for (const table of CLOUD_TABLES) {
        records[table] = mergeRecords(remote.records?.[table], local[table])
          .filter(rec => Number(deleted[`${table}:${rec.syncId}`] || 0) < Number(rec._syncUpdatedAt || 0));
      }
      // Deduplicate notes by (clientId, visitDate) after merge, keeping the
      // most complete / most recent. Prevents a remote sibling from reviving.
      const byKey = new Map();
      for (const n of records.notes || []) {
        const k = noteKeyOf(n);
        const prev = byKey.get(k);
        if (!prev
          || completion(n).done > completion(prev).done
          || (completion(n).done === completion(prev).done && Number(n._syncUpdatedAt || 0) > Number(prev._syncUpdatedAt || 0))) {
          if (prev?.syncId) deleted[`notes:${prev.syncId}`] = Date.now();
          byKey.set(k, n);
        } else if (n.syncId) {
          deleted[`notes:${n.syncId}`] = Date.now();
        }
      }
      records.notes = [...byKey.values()];
      for (const table of CLOUD_TABLES) {
        if (local[table].length > 0 && records[table].length === 0) {
          throw new Error(`Sync aborted to protect your data: local ${table} has ${local[table].length} record(s) but the merged set is empty.`);
        }
      }
      const oldBySyncId = {};
      for (const table of CLOUD_TABLES) oldBySyncId[table] = new Map(local[table].filter(x => x.syncId).map(x => [x.syncId, x]));
      const payload = { version: 1, records, deleted, syncedAt: new Date().toISOString() };
      const { error: writeError } = await cloud.from('caseflow_cloud').upsert({ user_id: cloudUser.id, payload, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
      if (writeError) throw writeError;
      localStorage.setItem('cf_cloud_deleted', JSON.stringify(deleted));
      const clientIdBySyncId = new Map();
      for (const table of CLOUD_TABLES) await DB.clear(table);
      for (const c of records.clients) {
        const old = oldBySyncId.clients.get(c.syncId);
        const { id: remoteId, ...clientData } = c;
        const id = await DB.put('clients', { ...clientData, ...(old ? { id: old.id } : {}) });
        clientIdBySyncId.set(c.syncId, id);
      }
      for (const table of ['notes', 'reminders']) for (const rec of records[table]) {
        const old = oldBySyncId[table].get(rec.syncId);
        const { id: remoteId, ...recordData } = rec;
        const clientId = rec.clientSyncId ? clientIdBySyncId.get(rec.clientSyncId) : rec.clientId;
        await DB.put(table, { ...recordData, ...(old ? { id: old.id } : {}), ...(clientId == null ? {} : { clientId }) });
      }
      if (!quiet) toast('Your notes and reminders are synced.');
      return true;
    } finally { cloudApplying = false; cloudSyncing = null; }
  })();
  return cloudSyncing;
}
function decodeVapidKey(value) {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(padded + '='.repeat((4 - padded.length % 4) % 4)), c => c.charCodeAt(0));
}
async function registerPushSubscription({ ask = false } = {}) {
  const publicKey = window.CASEFLOW_SUPABASE?.vapidPublicKey;
  if (!cloud || !cloudUser) throw new Error('Sign in before enabling push reminders.');
  if (!publicKey) throw new Error('Push setup is incomplete. Add the VAPID public key first.');
  if (!('PushManager' in window) || !('serviceWorker' in navigator) || !('Notification' in window)) throw new Error('This browser does not support push reminders. On iPhone, add Case Flow to the Home Screen.');
  let permission = Notification.permission;
  if (permission === 'default' && ask) permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error(permission === 'denied' ? 'Notifications are blocked in this browser’s site settings.' : 'Allow notifications to enable push reminders.');
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decodeVapidKey(publicKey) });
  const j = sub.toJSON();
  const { error } = await cloud.from('push_subscriptions').upsert({ user_id: cloudUser.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, updated_at: new Date().toISOString() }, { onConflict: 'endpoint' });
  if (error) throw error;
}
async function initCloud() {
  if (!cloudConfigured()) return;
  cloud = window.supabase.createClient(window.CASEFLOW_SUPABASE.url, window.CASEFLOW_SUPABASE.anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  const { data } = await cloud.auth.getSession(); cloudUser = data.session?.user || null;
  cloud.auth.onAuthStateChange((_event, session) => { cloudUser = session?.user || null; if (cloudUser) syncCloud({ quiet: true }).catch(() => {}); });
  if (cloudUser && navigator.onLine) await syncCloud({ quiet: true }).catch(() => {});
}
window.addEventListener('online', () => scheduleCloudSync());

/* ================= Dialogs ================= */
function openDialog(html, cls = '') {
  const d = $('#dlg'); d.className = cls; d.innerHTML = html; d.returnValue = ''; d.showModal(); return d;
}
function confirmBox(msg, okLabel = 'Delete') {
  return new Promise(res => {
    const d = openDialog(`<form method="dialog"><p>${esc(msg)}</p><div class="row"><button class="btn ghost" value="cancel">Cancel</button><button class="btn danger" value="ok">${esc(okLabel)}</button></div></form>`);
    d.onclose = () => res(d.returnValue === 'ok');
  });
}

/* ================= Dictation ================= */
let live = null;
function setStatus(msg) {
  let el = $('#listening');
  if (!el) { el = document.createElement('div'); el.id = 'listening'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
  el.textContent = msg; el.classList.toggle('show', !!msg);
}
function stopDictation() {
  if (!live) return;
  const l = live; live = null; clearTimeout(l.startTimer); clearInterval(l.silenceTimer); l.btn.classList.remove('on'); setStatus('');
  try { l.rec && (l.rec.abort ? l.rec.abort() : l.rec.stop()); } catch { /* ignore */ }
}
function dictationHelp() {
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (ios && standalone) return 'Voice dictation doesn’t work in a Home Screen app on iPhone. Tap the microphone on your keyboard instead.';
  if (/Firefox/.test(ua)) return 'Firefox doesn’t support voice dictation. Use Chrome, or the microphone on your keyboard.';
  return 'This browser can’t do voice dictation here. Use Chrome, or the microphone on your keyboard.';
}
let SILENCE_MS = 60000;
function toggleDictation(btn, ta) {
  if (live && live.btn === btn) { stopDictation(); return; }
  stopDictation();
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast(dictationHelp()); return; }
  const l = { btn, rec: null, started: false, quickFails: 0, lastActivity: Date.now() }; live = l;
  btn.classList.add('on'); setStatus('Starting microphone…');
  const cont = msg => toast(msg, { label: 'Continue', fn: () => toggleDictation(btn, ta) });
  l.silenceTimer = setInterval(() => {
    if (live === l && Date.now() - l.lastActivity > SILENCE_MS) { stopDictation(); cont('Stopped after a minute of silence.'); }
  }, 2000);
  const run = () => {
    if (live !== l) return;
    const rec = new SR(); l.rec = rec;
    let startedAt = Date.now(), gotAny = false, next = 0, committed = '';
    rec.lang = 'en-NZ'; rec.continuous = true; rec.interimResults = true;
    try { rec.maxAlternatives = 5; } catch { /* ignore if unsupported */ }
    clearTimeout(l.startTimer);
    if (!l.started) l.startTimer = setTimeout(() => {
      if (live === l && !l.started) { stopDictation(); toast('The microphone didn’t start. Check the site’s microphone permission and that you’re online, or use the microphone on your keyboard.'); }
    }, 6000);
    rec.onstart = () => { l.started = true; clearTimeout(l.startTimer); setStatus('Listening… tap the red mic to stop'); };
    rec.onresult = e => {
      gotAny = true; l.lastActivity = Date.now(); l.quickFails = 0;
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) {
          if (i < next) continue;
          next = i + 1;
          const raw = pickSpeechAlternative(e.results[i]);
          let piece = raw;
          if (committed && piece.startsWith(committed)) piece = piece.slice(committed.length).trim();
          if (piece) { addSpoken(ta, piece); committed = raw; }
          setStatus('Listening… tap the red mic to stop');
        } else interim += e.results[i][0].transcript;
      }
      if (interim) { const h = interim.trim(); setStatus('Hearing: ' + (h.length > 90 ? '…' + h.slice(-90) : h)); }
    };
    rec.onspeechstart = () => { l.lastActivity = Date.now(); };
    rec.onerror = e => {
      const msgs = {
        'not-allowed': 'The microphone is blocked. Allow it in your browser’s site settings, then try again.',
        'service-not-allowed': 'Voice dictation is turned off on this phone. Check your browser and Google app settings.',
        'audio-capture': 'No microphone found, or another app is using it.',
        'network': 'Dictation needs an internet connection.',
        'language-not-supported': 'This language isn’t supported for dictation on this phone.',
      };
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      stopDictation(); toast(msgs[e.error] || 'Dictation stopped (' + e.error + ').');
    };
    rec.onend = () => {
      if (live !== l) return;
      if (!gotAny && Date.now() - startedAt < 1500) l.quickFails++; else l.quickFails = 0;
      if (l.quickFails >= 3) { stopDictation(); cont('The microphone stopped.'); return; }
      setTimeout(run, 200);
    };
    try { rec.start(); } catch { stopDictation(); cont('Couldn’t restart the microphone.'); }
  };
  run();
}

/* ================= Helpers for splitting dictation into bullets ================= */
const BULLET_RE = /\b(?:bullet point|next point|new bullet|next bullet)\b[,.]?\s*/gi;
function breakLong(seg) {
  const words = seg.split(/\s+/);
  if (words.length <= 28) return [seg];
  const mid = words.length / 2; let best = -1, bd = 1e9;
  for (let i = 4; i < words.length - 4; i++) {
    const w = words[i].toLowerCase().replace(/[^a-z]/g, '');
    if (['and', 'then', 'but', 'also', 'while', 'because'].includes(w) || /,$/.test(words[i - 1])) { const d = Math.abs(i - mid); if (d < bd) { bd = d; best = i; } }
  }
  if (best < 0) best = Math.floor(mid);
  const tidy = x => x.replace(/[,;]+$/, '').trim();
  return [...breakLong(tidy(words.slice(0, best).join(' '))), ...breakLong(words.slice(best).join(' ').replace(/^(and|then|but|also)\s+/i, ''))];
}

/* ================= Professional wording, abbreviations & te reo Māori ================= */
const CUSTOM_WORDS_KEY = 'cf_custom_words';
function getCustomWords() {
  try {
    const list = JSON.parse(localStorage.getItem(CUSTOM_WORDS_KEY) || '[]');
    return Array.isArray(list) ? list.filter(x => x && typeof x.from === 'string' && typeof x.to === 'string' && x.from.trim() && x.to.trim()) : [];
  } catch { return []; }
}
function saveCustomWords(list) {
  localStorage.setItem(CUSTOM_WORDS_KEY, JSON.stringify(list));
}
const escReg = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const MAORI_DETECT_RE = /\b(?:wh[aā]nau|tamariki|k[oō]rero|p[eē]pi|mokopuna|rangatahi|kaum[aā]tua|kuia|koroua|matua|m[aā]tua|wahine|w[aā]hine|t[aā]ne|hap[uū]|iwi|marae|p[oō]whiri|poroporoaki|karakia|mihi|mihimihi|waiata|hongi|koha|hui|w[aā]nanga|r[uū]nanga|tikanga|kawa|kaupapa|manaaki(?:tanga)?|whakawhanaungatanga|kaitiakitanga|rangatiratanga|kotahitanga|aroha(?:nui)?|wairua|hauora|hinengaro|tinana|whakapapa|wh[aā]ngai|whakatauk[iī]|mauri|mana|ng[aā]kau|t[uū]puna|t[iī]puna|t[uū]rangawaewae|tangata|whenua|kaimahi|kai[aā]whina|[aā]whina|tuakana|teina|manuhiri|tautoko|k[oō]hanga|kura|k[aā]inga|oranga|whatu|p[uū]tea|p[aā]nui|tapu|noa|m[aā]ori|p[aā]keh[aā]|aotearoa|tiriti|waitangi)\b/gi;
function pickSpeechAlternative(res) {
  const top = (res[0]?.transcript || '').trim();
  if (!res || res.length <= 1) return top;
  const customTerms = getCustomWords().flatMap(w => [w.from, w.to]).filter(Boolean).map(s => s.toLowerCase());
  const scoreText = s => {
    const maoriHits = (s.match(MAORI_DETECT_RE) || []).length;
    const lower = s.toLowerCase();
    const customHits = customTerms.filter(t => lower.includes(t)).length;
    return maoriHits + customHits;
  };
  const topWords = top.split(/\s+/).filter(Boolean).length;
  let best = top, bestScore = scoreText(top);
  for (let k = 1; k < res.length; k++) {
    const alt = (res[k]?.transcript || '').trim();
    if (!alt) continue;
    const altWords = alt.split(/\s+/).filter(Boolean).length;
    if (Math.abs(altWords - topWords) > 2) continue;
    const s = scoreText(alt);
    if (s > bestScore) { best = alt; bestScore = s; }
  }
  return best;
}

const keepCase = rep => m => (m[0] === m[0].toUpperCase() && m[0] !== m[0].toLowerCase()) ? rep.charAt(0).toUpperCase() + rep.slice(1) : rep;
const ACRONYMS = [
  'AOD', 'CAMHS', 'CYP', 'CYFS', 'DHB', 'FGC', 'FH', 'FOC', 'FOO', 'FS',
  'GP', 'KRA', 'MH', 'MOC', 'MSD', 'NFA', 'OT', 'SW', 'SWRB', 'WINZ', 'YP',
  'MGM', 'MGF', 'PGM', 'PGF', 'HV', 'DNA', 'DNKA', 'ECE', 'FV', 'CFP', 'ACC',
];
const ABBR_RULES = [
  ...ACRONYMS.map(a => [new RegExp(`\\b${a}\\b`, 'gi'), a]),
  ...ACRONYMS.filter(a => a !== 'OT').map(a => [new RegExp(`\\b${a.split('').join('(?:\\.\\s*|\\s+)')}\\b`, 'gi'), a]),
  [/\bo\.\s*t\b/gi, 'OT'],
  [/\bp(?:\.\s*|\s+)o(?:\.\s*|\s+)p\b/gi, 'POP'],
  [/\bf\s*\/\s*u\b/gi, 'F/U'],
  [/\ba\s*\/\s*p\b/gi, 'A/P'],
  [/\bc\s*\/\s*n\b/gi, 'C/N'],
];
/* Spoken forms: full phrases and letter names -> abbreviations (from NZ Social Work Abbreviations list) */
const ABBR_PHRASES = [
  ['mother of (?:the )?child', 'MOC'], ['father of (?:the )?child', 'FOC'], ['parent of (?:the )?child', 'POP'],
  ['family group conference', 'FGC'], ['alcohol and (?:other )?drugs?', 'AOD'], ['alcohol (?:&|and) other drug', 'AOD'],
  ['child and adolescent mental health(?: services?)?', 'CAMHS'], ['child,? young person', 'CYP'],
  ['child,? youth and family(?: services)?', 'CYFS'], ['district health board', 'DHB'], ['family harm', 'FH'],
  ['family of origin', 'FOO'], ['key result area', 'KRA'], ['ministry of social development', 'MSD'],
  ['no further action', 'NFA'], ['social workers? registration board', 'SWRB'], ['work and income(?: new zealand)?', 'WINZ'],
  ['young person', 'YP'], ['social worker', 'SW'], ['general practitioner', 'GP'],
  ['did not keep (?:the |an? )?appointment', 'DNKA'], ['did not attend', 'DNA'],
  ['maternal grandmother', 'MGM'], ['maternal grandfather', 'MGF'], ['paternal grandmother', 'PGM'], ['paternal grandfather', 'PGF'],
  ['follow[- ]up', 'F/U'], ['action plan', 'A/P'], ['case note', 'C/N'], ['home visit', 'HV'],
].map(([ph, ab]) => [new RegExp(`\\b${ph}\\b`, 'gi'), ab]);
const LETTER_NAMES = {
  A: 'ay|a', B: 'bee|b', C: 'see|sea|c', D: 'dee|d', E: 'ee|e', F: 'eff|f', G: 'gee|g', H: 'aitch|h', I: 'eye|i', J: 'jay|j',
  K: 'kay|k', L: 'el|l', M: 'em|m', N: 'en|n', O: 'oh|o', P: 'pee|p', Q: 'queue|q', R: 'are|r', S: 'ess|s', T: 'tee|t',
  U: 'you|u', V: 'vee|v', W: 'double you|double u|w', X: 'ex|x', Y: 'why|y', Z: 'zed|zee|z',
};
const ABBR_LETTER_NAME_RULES = ACRONYMS.filter(a => a.length >= 2 && a !== 'OT')
  .map(a => [new RegExp(`\\b${a.split('').map(ch => `(?:${LETTER_NAMES[ch]})`).join('[\\s.,-]+')}\\b`, 'gi'), a]);
function applyAbbreviations(text) {
  let t = String(text);
  for (const [re, rep] of ABBR_PHRASES) t = t.replace(re, rep);
  for (const [re, rep] of ABBR_RULES) t = t.replace(re, rep);
  for (const [re, rep] of ABBR_LETTER_NAME_RULES) t = t.replace(re, rep);
  t = t.replace(/\bo[\s.]+t\b/gi, 'OT').replace(/\boh\s+tee\b/gi, 'OT').replace(/\bp[\s.]+o[\s.]+p\b/gi, 'POP');
  return t;
}
const MAORI_RULES = [
  [/\bwh[aā]nau ora\b/gi, 'Whānau Ora'],
  [/\bk[aā]inga ora\b/gi, 'Kāinga Ora'],
  [/\b(?:oranga tamariki|orange tamariki|oranga tamaricky|orunga tamariki)\b/gi, 'Oranga Tamariki'],
  [/\bte (?:whatu|fatu|wha ?tu|wa ?tu) (?:ora|aura)\b/gi, 'Te Whatu Ora'],
  [/\bte puni k[oō]kiri\b/gi, 'Te Puni Kōkiri'],
  [/\bte tiriti o waitangi\b/gi, 'Te Tiriti o Waitangi'],
  [/\bte tiriti\b/gi, 'Te Tiriti'],
  [/\bte ao m[aā]ori\b/gi, 'Te Ao Māori'],
  [/\bte reo m[aā]ori\b/gi, 'Te Reo Māori'],
  [/\b(?:k[oō]hanga|cohanga) reo\b/gi, 'Kōhanga Reo'],
  [/\bkura kaupapa\b/gi, 'Kura Kaupapa'],
  [/\b(?:tangata whenua|tungata whenua|tangata fenua)\b/gi, keepCase('tangata whenua')],
  [/\bmana whenua\b/gi, keepCase('mana whenua')],
  [/\bm[aā]ori\b/gi, 'Māori'],
  [/\b(?:p[aā]keh[aā]|packeha|pakiha|parkeha)\b/gi, 'Pākehā'],
  [/\b(?:aotearoa|owtearoa)\b/gi, 'Aotearoa'],
  [/\b(?:whanau|fanau|farnau|farnow|whano|whanow|phanau|fanow)\b/gi, keepCase('whānau')],
  [/\b(?:pepi|paypi|peppi)\b/gi, keepCase('pēpi')],
  [/\b(?:korero|corero|koriro|coreero)\b/gi, keepCase('kōrero')],
  [/\b(?:tamariki|tamaricky|tammariki|tomariki)\b/gi, keepCase('tamariki')],
  [/\b(?:mokopuna|mokapuna|mockopuna)\b/gi, keepCase('mokopuna')],
  [/\b(?:kaumatua|cowmatua|kaumutua)\b/gi, keepCase('kaumātua')],
  [/\b(?:karakia|carakia|karakea)\b/gi, keepCase('karakia')],
  [/\b(?:kaupapa|cowpapa|kaupappa)\b/gi, keepCase('kaupapa')],
  [/\b(?:powhiri|powiri|pohiri)\b/gi, keepCase('pōwhiri')],
  [/\b(?:wairua|wyrua|wairu)\b/gi, keepCase('wairua')],
  [/\b(?:tikanga|teekanga|tikunga)\b/gi, keepCase('tikanga')],
  [/\b(?:manaakitanga|manakitanga|mana kitanga)\b/gi, keepCase('manaakitanga')],
  [/\bmanaki\b/gi, keepCase('manaaki')],
  [/\b(?:whakawhanaungatanga|fakawhanaungatanga|whakafanautanga)\b/gi, keepCase('whakawhanaungatanga')],
  [/\b(?:whakapapa|fakapapa)\b/gi, keepCase('whakapapa')],
  [/\b(?:whangai|fangai)\b/gi, keepCase('whāngai')],
  [/\bwhakatauki\b/gi, keepCase('whakataukī')],
  [/\b(?:kaimahi|kaimahee)\b/gi, keepCase('kaimahi')],
  [/\b(?:kaiawhina|kaiawina)\b/gi, keepCase('kaiāwhina')],
  [/\bawhina\b/gi, keepCase('āwhina')],
  [/\b(?:hauora|howora)\b/gi, keepCase('hauora')],
  [/\b(?:hinengaro|hinengaru)\b/gi, keepCase('hinengaro')],
  [/\b(?:kohanga|cohanga)\b/gi, keepCase('kōhanga')],
  [/\b(?:kainga|kynga)\b/gi, keepCase('kāinga')],
  [/\b(?:hapu|hapuu|haapu)\b/gi, keepCase('hapū')],
  [/\b(?:wananga|warnanga|waananga)\b/gi, keepCase('wānanga')],
  [/\b(?:runanga|roonanga|ruunanga)\b/gi, keepCase('rūnanga')],
  [/\b(?:tupuna|toopuna)\b/gi, keepCase('tūpuna')],
  [/\b(?:tipuna|teepuna)\b/gi, keepCase('tīpuna')],
  [/\bturangawaewae\b/gi, keepCase('tūrangawaewae')],
  [/\bngakau\b/gi, keepCase('ngākau')],
  [/\bputea\b/gi, keepCase('pūtea')],
  [/\bpanui\b/gi, keepCase('pānui')],
  [/\b(?:waiata|wyata)\b/gi, keepCase('waiata')],
  [/\b(?:manuhiri|manuheeri)\b/gi, keepCase('manuhiri')],
];

const KUPU_BAR = [
  'whānau', 'tamariki', 'pēpi', 'mokopuna', 'kōrero', 'kaupapa', 'karakia', 'marae',
  'kaumātua', 'wairua', 'tikanga', 'manaakitanga', 'whakawhanaungatanga', 'hapū', 'iwi',
  'Oranga Tamariki', 'Te Whatu Ora', 'Kāinga Ora',
];
const MAORI_SOUNDALIKE_RULES = [
  [/\b(?:far now|farno|funnel)\b/gi, keepCase('whānau')],
  [/\b(?:my eye|mirai|marai)\b/gi, keepCase('marae')],
  [/\b(?:tommy ricky|tammy ricky|tummy ricky)\b/gi, keepCase('tamariki')],
  [/\b(?:cow papa|co papa)\b/gi, keepCase('kaupapa')],
  [/\b(?:carry kia|kara kia|car a kia)\b/gi, keepCase('karakia')],
  [/\b(?:peppy|pay pea)\b/gi, keepCase('pēpi')],
  [/\b(?:core arrow|co arrow)\b/gi, keepCase('kōrero')],
  [/\b(?:why rua|wire rua)\b/gi, keepCase('wairua')],
  [/\b(?:tea tree|te treaty)\b/gi, 'Te Tiriti'],
  [/\b(?:mock o puna|mock up una|mocha puna)\b/gi, keepCase('mokopuna')],
  [/\b(?:cow matua|cow mature)\b/gi, keepCase('kaumātua')],
  [/\b(?:man a ki tanga|mana key tanga)\b/gi, keepCase('manaakitanga')],
  [/\b(?:ko hanga|co hanger)\b/gi, keepCase('kōhanga')],
  [/\bhooey\b/gi, keepCase('hui')],
  [/\b(?:tangy|tongi)\b/gi, keepCase('tangi')],
];

const POLISH_RULES = [
  [/\b(?:um+|uh+|erm|you know|kind of|sort of|kinda|sorta|basically|literally|pretty much|really)\b[,]?\s*/gi, ''],
  [/\bgonna\b/gi, 'going to'], [/\bwanna\b/gi, 'want to'], [/\bgotta\b/gi, 'have to'],
  [/\b(?:yeah|yep|yup)\b/gi, 'yes'], [/\bnah\b/gi, 'no'], [/\bkids\b/gi, 'children'], [/\bkid\b/gi, 'child'],
  [/\bcan['’]t\b/gi, 'cannot'], [/\bwon['’]t\b/gi, 'will not'], [/\bdon['’]t\b/gi, 'do not'], [/\bdoesn['’]t\b/gi, 'does not'],
  [/\bdidn['’]t\b/gi, 'did not'], [/\bisn['’]t\b/gi, 'is not'], [/\baren['’]t\b/gi, 'are not'], [/\bwasn['’]t\b/gi, 'was not'],
  [/\bweren['’]t\b/gi, 'were not'], [/\bhasn['’]t\b/gi, 'has not'], [/\bhaven['’]t\b/gi, 'have not'], [/\bhadn['’]t\b/gi, 'had not'],
  [/\bcouldn['’]t\b/gi, 'could not'], [/\bwouldn['’]t\b/gi, 'would not'], [/\bshouldn['’]t\b/gi, 'should not'],
  [/\b(he|she)['’]s (?!got\b|been\b|had\b|gone\b|done\b)/gi, '$1 is '], [/\bit['’]s\b/gi, 'it is'], [/\bthat['’]s\b/gi, 'that is'], [/\bthere['’]s\b/gi, 'there is'],
  [/\b(we|they|you)['’]re\b/gi, '$1 are'], [/\b(we|they|you)['’]ve\b/gi, '$1 have'], [/\b(we|they|you|he|she)['’]ll\b/gi, '$1 will'],
  [/\bi['’]m\b/gi, 'I am'], [/\bi['’]ve\b/gi, 'I have'], [/\bi['’]ll\b/gi, 'I will'], [/\bi['’]d\b/gi, 'I would'],
  [/(^|[^A-Za-z’'])i(?=[^A-Za-z’']|$)/g, '$1I'],
  [/\bI saw (?=(?:the |a |their |her |his )?(?:child|children|tamariki|mokopuna|rangatahi|baby|pepi|pēpi|infant|toddler|boy|girl)\b)/g, 'SW sighted '],
  [/\bI (?:could see|saw|observed|noticed) /g, 'SW observed '],
  [/\bI (?:talked|chatted) (?:about|with|to) /g, 'SW spoke with '],
  [/\bI (?:think|feel) (?:that )?/g, 'SW’s impression is that '],
  [/\bI felt (?:that )?/g, 'SW formed the impression that '],
  [/\bI am\b/g, 'SW is'], [/\bI have\b/g, 'SW has'], [/\bI would\b/g, 'SW would'], [/\bI will\b/g, 'SW will'],
  [/\bI\b/g, 'SW'], [/\b(with|to|told|asked|for|gave|showed) me\b/g, '$1 SW'], [/\bmy\b/g, 'SW’s'],
  [/\btold SW (?:that )?/g, 'advised SW that '],
  [/\b(?:said|says|mentioned|stated) that\b/gi, 'reported that'],
  [/\b(?:said|says|mentioned|stated)\s+(?!to\b|that\b|yes\b|no\b|hello\b|hi\b|thanks\b|thank\b)/gi, 'reported that '],
  [/\b(?:looked|looks|seemed|seems)\s+(?=(?:well|happy|healthy|content|settled|tired|upset|calm|unwell|clean|comfortable|sad|anxious|relaxed|distressed|engaged|good|fine|ok|okay)\b)/gi, 'appeared '],
  [/\blooked like\b/gi, 'appeared to be'], [/\btalked about\b/gi, 'discussed'], [/\ba bit\b/gi, 'somewhat'],
  [/\bfamily start\b/gi, 'Family Start'], [/\bplunket\b/gi, 'Plunket'],
  ...ABBR_RULES,
  [/\bSW SW\b/g, 'SW'], [/\s{2,}/g, ' '], [/\s+([,.;])/g, '$1'],
];
function applyMaoriAndCustom(text, capFirst = false) {
  let t = String(text);
  const sep = 'A-Za-z0-9\\u00C0-\\u024F\\u1E00-\\u1EFF';
  for (const { from, to } of getCustomWords()) {
    const f = from.trim(), r = to.trim();
    if (!f || !r) continue;
    t = t.replace(new RegExp(`(^|[^${sep}])${escReg(f)}(?=[^${sep}]|$)`, 'gi'), (_, p1) => p1 + r);
  }
  for (const [re, rep] of MAORI_RULES) t = t.replace(re, rep);
  if (localStorage.getItem('cf_maori_boost') === '1') {
    for (const [re, rep] of MAORI_SOUNDALIKE_RULES) t = t.replace(re, rep);
  }
  t = applyAbbreviations(t).trim();
  return capFirst && t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}
function professionalise(text, capFirst = true) {
  let t = applyMaoriAndCustom(text, false);
  for (const [re, rep] of POLISH_RULES) t = t.replace(re, rep);
  t = applyMaoriAndCustom(t, false).trim().replace(/^[,;\s]+/, '');
  return capFirst && t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}
function fixWordDialog(rawPhrase, ta) {
  return new Promise(res => {
    const d = openDialog(`<form method="dialog"><h2>Fix misheard word</h2>
      <p class="hint">Trim to just the misheard word(s), then pick or type the Māori kupu.</p>
      <label for="fxFrom">Heard as</label>
      <input id="fxFrom" type="text" autocomplete="off" value="${esc(rawPhrase)}" required>
      <label for="fxTo" style="margin-top:.6rem">Replace with</label>
      <input id="fxTo" type="text" autocomplete="off" placeholder="e.g. whānau" required>
      <div class="chips kupubar" style="margin-top:.6rem">${KUPU_BAR.map(k => `<button type="button" class="chip kupu" data-fk="${esc(k)}">${esc(k)}</button>`).join('')}</div>
      <p class="err" id="fxErr"></p>
      <div class="row"><button class="btn ghost" value="cancel">Cancel</button><button class="btn" value="ok">Save &amp; fix</button></div></form>`);
    $$('[data-fk]', d).forEach(b => b.onclick = () => { $('#fxTo', d).value = b.dataset.fk; });
    $('form', d).addEventListener('submit', e => {
      if (e.submitter && e.submitter.value === 'cancel') return;
      if (!$('#fxFrom', d).value.trim() || !$('#fxTo', d).value.trim()) {
        e.preventDefault(); $('#fxErr', d).textContent = 'Enter both the misheard words and the replacement.';
      }
    });
    d.onclose = () => {
      if (d.returnValue !== 'ok') return res(false);
      const from = $('#fxFrom', d).value.trim(), to = $('#fxTo', d).value.trim();
      const next = getCustomWords().filter(w => w.from.toLowerCase() !== from.toLowerCase());
      next.push({ from, to }); saveCustomWords(next);
      if (ta) {
        const sep = 'A-Za-z0-9\\u00C0-\\u024F\\u1E00-\\u1EFF';
        ta.value = ta.value.replace(new RegExp(`(^|[^${sep}])${escReg(from)}(?=[^${sep}]|$)`, 'gi'), (_, p1) => p1 + to);
        ta.dispatchEvent(new Event('input', { bubbles: true }));
      }
      toast(`Saved: ${from} → ${to}`);
      res(true);
    };
  });
}

/* ================= PIN lock ================= */
const PIN_KEY = 'cf_pin';
let locked = false, hiddenAt = 0;
const hasPin = () => !!localStorage.getItem(PIN_KEY);
async function hashPin(pin, salt) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + pin));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function setPin(pin) {
  const salt = crypto.getRandomValues(new Uint32Array(4)).join('-');
  localStorage.setItem(PIN_KEY, JSON.stringify({ salt, hash: await hashPin(pin, salt) }));
}
async function checkPin(pin) {
  const s = JSON.parse(localStorage.getItem(PIN_KEY) || 'null');
  return !!s && (await hashPin(pin, s.salt)) === s.hash;
}
function lock() {
  if (leaveNote) { const f = leaveNote; leaveNote = null; f(); }
  locked = true; stopDictation(); document.body.classList.add('locked');
  app.innerHTML = `<form class="lock" id="lockf"><h1>Case Flow</h1><p class="muted">Enter your PIN to continue.</p>
    <input id="pin" type="password" inputmode="numeric" autocomplete="off" aria-label="PIN"><p class="err" id="lerr"></p>
    <button class="btn" type="submit">Unlock</button></form>`;
  $('#pin').focus();
  $('#lockf').onsubmit = async e => {
    e.preventDefault();
    if (await checkPin($('#pin').value)) {
      locked = false; document.body.classList.remove('locked');
      unlockTodayTheme();
      route(); checkReminders(); flushPending();
    } else { $('#lerr').textContent = 'That PIN isn’t right.'; $('#pin').value = ''; }
  };
}
function pinDialog() {
  return new Promise(res => {
    const d = openDialog(`<form method="dialog"><h2>Set a PIN</h2><label for="p1">New PIN (4 to 12 digits)</label>
      <input id="p1" type="password" inputmode="numeric" autocomplete="off"><label for="p2" style="margin-top:.6rem">Repeat PIN</label>
      <input id="p2" type="password" inputmode="numeric" autocomplete="off"><p class="err" id="perr"></p>
      <div class="row"><button class="btn ghost" value="cancel">Cancel</button><button class="btn" value="ok">Save PIN</button></div></form>`);
    $('form', d).addEventListener('submit', e => {
      if (e.submitter && e.submitter.value === 'cancel') return;
      const a = $('#p1').value, b = $('#p2').value;
      if (!/^\d{4,12}$/.test(a)) { e.preventDefault(); $('#perr').textContent = 'Use 4 to 12 digits.'; }
      else if (a !== b) { e.preventDefault(); $('#perr').textContent = 'The PINs don’t match.'; }
    });
    d.onclose = () => res(d.returnValue === 'ok' ? $('#p1').value : null);
  });
}

/* ================= Reminders ================= */
const pending = [];
function showAlert(r, late) {
  const el = document.createElement('div'); el.className = 'alert'; el.setAttribute('role', 'alert');
  el.innerHTML = `<div><strong>${late ? 'Missed reminder' : 'Reminder'}</strong><span>${esc(r.title)}</span></div><button type="button">Dismiss</button>`;
  $('button', el).onclick = () => el.remove();
  $('#alerts').appendChild(el);
}
function flushPending() { pending.splice(0).forEach(r => showAlert(r, true)); }
function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)(); const o = ctx.createOscillator(); const g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination); o.frequency.value = 880; g.gain.value = 0.15; o.start(); o.stop(ctx.currentTime + 0.4);
  } catch { /* ignore */ }
}
async function notify() {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const reg = await navigator.serviceWorker.ready;
    reg.showNotification('Case Flow reminder', { body: 'Open Case Flow to see it.', tag: 'cf-reminder', renotify: true, vibrate: [300, 150, 300], icon: 'icons/icon-192.png' });
  } catch { /* ignore */ }
}
function fire(r, late) {
  notify();
  if (locked) { pending.push(r); return; }
  showAlert(r, late); beep();
  if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
}
async function checkReminders() {
  const now = Date.now();
  let changed = false;
  for (const r of await DB.all('reminders')) {
    if (r.done || r.time > now) continue;
    fire(r, now - r.time > 120000);
    if (r.repeatDaily) {
      const d = new Date(r.time);
      while (d.getTime() <= now) d.setDate(d.getDate() + 1);
      r.time = d.getTime();
    } else r.done = true;
    await DB.put('reminders', r); changed = true;
  }
  if (changed && !locked && ['#/reminders', '#/today', '#/aroha', '#/tasks'].includes(location.hash)) route();
}
function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(text instanceof Blob ? text : new Blob([text], { type })); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
/* Turn spoken/typed natural language into a timestamp. Understands:
   today, tomorrow, in N days/weeks, weekday names, next week/month,
   times like "2pm", "14:30", "noon", "morning", "afternoon". */
function normalizeSpokenTime(text) {
  const numWords = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
  return String(text || '')
    .replace(/\bat\s+/gi, ' ')
    .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/gi, m => numWords[m.toLowerCase()] ?? m);
}
const PLAN_DEFAULT_HOUR = 9;
const PLAN_DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const PLAN_NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
function parsePlanTime(text, now = Date.now()) {
  const s = String(text || '').toLowerCase(), d = new Date(now);
  let m, dated = true;
  if (/\btoday\b/.test(s)) { /* today */ }
  else if (/\btomorrow\b/.test(s)) d.setDate(d.getDate() + 1);
  else if ((m = s.match(/\bin (\d+|an?|one|two|three|four|five|six|seven) (day|week)s?\b/))) {
    const n = +m[1] || PLAN_NUM[m[1]]; d.setDate(d.getDate() + n * (m[2] === 'week' ? 7 : 1));
  }
  else if ((m = s.match(/\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/))) {
    let diff = (PLAN_DAYS.indexOf(m[1]) - d.getDay() + 7) % 7; if (diff === 0) diff = 7;
    d.setDate(d.getDate() + diff);
  }
  else if (/\bnext week\b/.test(s)) d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
  else if (/\bnext month\b/.test(s)) d.setMonth(d.getMonth() + 1);
  else dated = false;
  let hour = PLAN_DEFAULT_HOUR, min = 0, timed = true;
  const t = s.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/) || s.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (t) {
    hour = +t[1]; min = +(t[2] || 0);
    if (t[3] === 'pm' && hour < 12) hour += 12;
    if (t[3] === 'am' && hour === 12) hour = 0;
  } else if (/\bnoon\b/.test(s)) hour = 12;
  else if (/\bafternoon\b/.test(s)) hour = 14;
  else if (/\bmorning\b/.test(s)) hour = 9;
  else timed = false;
  d.setHours(hour, min, 0, 0);
  if (!dated) {
    if (timed && d.getTime() > now) return d.getTime();
    if (timed) d.setDate(d.getDate() + 1);
    else { d.setHours(PLAN_DEFAULT_HOUR, 0, 0, 0); d.setDate(d.getDate() + 1); }
    while ([0, 6].includes(d.getDay()) && !timed) d.setDate(d.getDate() + 1);
  }
  if (d.getTime() <= now) return now + 3600000;
  return d.getTime();
}
function friendlyWhen(ms) {
  const d = new Date(ms), t0 = new Date(); t0.setHours(0, 0, 0, 0);
  const days = Math.round((new Date(ms).setHours(0, 0, 0, 0) - t0.getTime()) / 86400000);
  const time = d.toLocaleTimeString('en-NZ', { hour: 'numeric', minute: '2-digit' });
  const day = days === 0 ? 'Today' : days === 1 ? 'Tomorrow'
    : d.toLocaleDateString('en-NZ', { weekday: 'long', day: 'numeric', month: 'short' });
  return `${day}, ${time}`;
}
function reminderDialog(clientId, defaultTitle) {
  return new Promise(res => {
    const d = openDialog(`<form method="dialog"><h2>New reminder</h2>
      <label for="rt">What to remember</label>
      <div class="voicefield">
        <input id="rt" type="text" value="${esc(defaultTitle)}" required>
        ${micBtn('rt', 'Dictate reminder')}
      </div>
      <label for="rw" style="margin-top:.7rem">When</label>
      <div class="voicefield">
        <input id="rw" type="text" autocomplete="off" placeholder="e.g. tomorrow 2pm, Friday morning, in 3 days, next Monday at noon" required>
        ${micBtn('rw', 'Dictate when')}
      </div>
      <p class="hint" id="rwpreview" aria-live="polite"></p>
      <label class="check" style="margin-top:.8rem"><input id="rr" type="checkbox"> Repeat daily</label><p class="err" id="rerr"></p>
      <div class="row"><button class="btn ghost" value="cancel">Cancel</button><button class="btn" value="ok">Save reminder</button></div></form>`);
    const updatePreview = () => {
      const txt = $('#rw').value.trim();
      if (!txt) { $('#rwpreview').textContent = ''; return; }
      const t = parsePlanTime(normalizeSpokenTime(txt));
      $('#rwpreview').textContent = '→ ' + friendlyWhen(t);
    };
    $('#rw').addEventListener('input', updatePreview);
    $$('.mic', d).forEach(b => b.onclick = () => toggleDictation(b, $('#' + b.dataset.for)));
    $('form', d).addEventListener('submit', async e => {
      if (e.submitter && e.submitter.value === 'cancel') return;
      const whenText = $('#rw').value.trim();
      const repeat = $('#rr').checked;
      if (!$('#rt').value.trim() || !whenText) {
        e.preventDefault(); $('#rerr').textContent = 'Add a title and when to remember it.'; return;
      }
      const time = parsePlanTime(normalizeSpokenTime(whenText));
      if (!repeat && time <= Date.now()) {
        e.preventDefault(); $('#rerr').textContent = 'That time has already passed. Try “tomorrow morning” or “Friday 2pm”.'; return;
      }
      d.dataset.rec = JSON.stringify({ title: $('#rt').value.trim(), time, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', clientId, repeatDaily: repeat, done: false });
    });
    d.onclose = async () => {
      if (d.returnValue !== 'ok' || !d.dataset.rec) return res(false);
      await DB.put('reminders', JSON.parse(d.dataset.rec)); res(true);
    };
  });
}

/* ================= Word document ================= */
const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
function crc32(buf) {
  if (!crc32.t) { crc32.t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crc32.t[n] = c >>> 0; } }
  let crc = -1; for (let i = 0; i < buf.length; i++) crc = crc32.t[(crc ^ buf[i]) & 255] ^ (crc >>> 8);
  return (crc ^ -1) >>> 0;
}
function zipStore(files) {
  const enc = new TextEncoder(), u16 = n => [n & 255, (n >> 8) & 255], u32 = n => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
  const out = [], central = []; let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name), data = enc.encode(f.data), crc = crc32(data);
    const local = [0x50, 0x4b, 3, 4, ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0)];
    central.push([0x50, 0x4b, 1, 2, ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset), ...name]);
    out.push(new Uint8Array(local), name, data);
    offset += local.length + name.length + data.length;
  }
  const cd = central.flat();
  out.push(new Uint8Array(cd), new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...u16(files.length), ...u16(files.length), ...u32(cd.length), ...u32(offset), 0, 0]));
  return new Blob(out, { type: DOCX_MIME });
}
const xmlEsc = t => String(t).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
function buildDocx(rec) {
  const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
  const run = t => `<w:r><w:rPr><w:lang w:val="en-NZ"/></w:rPr><w:t xml:space="preserve">${xmlEsc(t)}</w:t></w:r>`;
  const para = t => `<w:p>${t ? run(t) : ''}</w:p>`;
  const bullet = t => `<w:p><w:pPr><w:pStyle w:val="ListParagraph"/><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr>${run(t)}</w:p>`;
  const [y, m, d] = (rec.visitDate || toDateInput(rec.dateTime)).split('-');
  const body = [para(`Date: ${d}/${m}/${y}`), para(`Present: ${rec.present || ''}`.trim()), para(`Purpose: ${rec.purpose || ''}`.trim()), para(`Child sighted: ${rec.childSighted || ''}`.trim())];
  for (const [k, label] of SECTIONS) {
    body.push(para(label + ':'));
    String(rec[k] || '').split(/\r?\n/).map(l => l.replace(/^\s*[-•*–]\s+/, '').trim()).filter(Boolean).forEach(l => body.push(bullet(l)));
  }
  const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  return zipStore([
    { name: '[Content_Types].xml', data: xml + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/></Types>' },
    { name: '_rels/.rels', data: xml + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="word/document.xml"/></Relationships>` },
    { name: 'word/_rels/document.xml.rels', data: xml + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${R}/numbering" Target="numbering.xml"/></Relationships>` },
    { name: 'word/document.xml', data: xml + `<w:document ${W}><w:body>${body.join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>` },
    { name: 'word/styles.xml', data: xml + `<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Aptos" w:hAnsi="Aptos" w:eastAsia="Aptos" w:cs="Aptos"/><w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="en-NZ" w:eastAsia="en-US" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="278" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style><w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/><w:uiPriority w:val="34"/><w:qFormat/><w:pPr><w:ind w:left="720"/><w:contextualSpacing/></w:pPr></w:style></w:styles>` },
    { name: 'word/numbering.xml', data: xml + `<w:numbering ${W}><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="\uF0B7"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr><w:rPr><w:rFonts w:ascii="Symbol" w:hAnsi="Symbol" w:hint="default"/></w:rPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>` },
  ]);
}
function docxName(rec, client) {
  const [y, m, d] = (rec.visitDate || toDateInput(rec.dateTime)).split('-');
  return `Case note - ${client.name} - ${d}-${m}-${y}.docx`.replace(/[\\/:*?"<>|]/g, '');
}
async function sendWord(rec, client) {
  const fname = docxName(rec, client), blob = buildDocx(rec);
  const file = new File([blob], fname, { type: DOCX_MIME });
  const email = localStorage.getItem('cf_email') || '';
  if (email && navigator.clipboard) { try { await navigator.clipboard.writeText(email); toast('Your email address is copied. Paste it in the To box.'); } catch { /* ignore */ } }
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Case note', text: 'Case note attached.' }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  download(fname, blob, DOCX_MIME);
  toast('Word file saved. Attach it to the email that opens.');
  setTimeout(() => { location.href = 'mailto:' + encodeURIComponent(email) + '?subject=' + encodeURIComponent('Case note') + '&body=' + encodeURIComponent('Case note attached.'); }, 600);
}

/* ================= Views ================= */
const head = (title, back, extra = '') => `<header class="bar"><a class="back" href="${back}" aria-label="Back">${ICON_BACK}</a><h1>${esc(title)}</h1>${extra}</header>`;

async function clientsView() {
  const clients = (await DB.all('clients')).sort((a, b) => a.name.localeCompare(b.name));
  const stats = {}; let drafts = 0;
  for (const n of await DB.all('notes')) {
    const c = completion(n); const st = stats[n.clientId] || (stats[n.clientId] = { count: 0, drafts: 0 });
    st.count++; if (c.done < c.total) { st.drafts++; drafts++; }
  }
  const ticks = Array.from({ length: MAX_CLIENTS }, (_, i) => `<i class="${i < clients.length ? 'on' : ''}"></i>`).join('');
  app.innerHTML = `<header class="hero"><h1>Case Flow Pro</h1><div class="meter" role="img" aria-label="${clients.length} of ${MAX_CLIENTS} clients">${ticks}</div>
      <p>${clients.length} of ${MAX_CLIENTS} clients${drafts ? ` · ${drafts} draft note${drafts === 1 ? '' : 's'} to finish` : ''}</p></header>
    <div class="actions" style="margin-bottom:1rem"><a class="btn" id="newclient" href="#/client/new">+ New client</a></div>
    ${clients.length ? `<ul class="list">${clients.map(c => { const st = stats[c.id] || { count: 0, drafts: 0 }; const sub = [c.culturalName, c.pronouns].filter(Boolean).join(' · ');
      return `<li><a class="crow" href="#/client/${c.id}"><span class="avatar" aria-hidden="true">${esc(initials(c.name))}</span><span class="cmeta"><strong>${esc(c.name)}</strong><span>${esc(sub || (st.count + (st.count === 1 ? ' note' : ' notes')))}</span></span>${st.drafts ? `<span class="pill warn">${st.drafts} draft${st.drafts === 1 ? '' : 's'}</span>` : ''}<span class="chev" aria-hidden="true">›</span></a></li>`; }).join('')}</ul>`
      : '<p class="empty">No clients yet. Add your first client to start taking notes.</p>'}`;
  $('#newclient').onclick = e => { if (clients.length >= MAX_CLIENTS) { e.preventDefault(); toast('You’ve reached the 20 client limit.'); } };
}

async function clientForm(id) {
  const c = id ? await DB.get('clients', id) : null;
  if (id && !c) { location.hash = '#/'; return; }
  const n = await DB.all('clients');
  if (!id && n.length >= MAX_CLIENTS) { toast('You’ve reached the 20 client limit.'); location.hash = '#/'; return; }
  app.innerHTML = `${head(id ? 'Edit client' : 'New client', id ? `#/client/${id}` : '#/', id ? '<button class="btn small ghost danger-text" id="del" type="button">Delete</button>' : '')}
    <form id="cf" class="stack">
      <div><label for="name">Name</label><input id="name" type="text" required autocomplete="off" value="${esc(c?.name)}"></div>
      <div><label for="up">Usually present (fills each new note)</label><input id="up" type="text" autocomplete="off" placeholder="SW, Mum, Nana" value="${esc((c?.usualPresent ?? ['SW']).join(', '))}"></div>
      <button class="btn" type="submit">Save client</button></form>`;
  $('#cf').onsubmit = async e => {
    e.preventDefault();
    const rec = { ...(c || {}), name: $('#name').value.trim(), usualPresent: splitNames($('#up').value) };
    const newId = await DB.put('clients', rec);
    location.hash = `#/client/${c ? id : newId}`;
  };
  if (id) $('#del').onclick = async () => {
    if (!await confirmBox('Delete this client, all their case notes and their reminders? This can’t be undone.')) return;
    for (const x of await DB.notesFor(id)) await DB.del('notes', x.id);
    for (const r of await DB.all('reminders')) if (r.clientId === id) await DB.del('reminders', r.id);
    saveManualTasks(getManualTasks().filter(t => t.clientId !== id));
    await DB.del('clients', id); location.hash = '#/';
  };
}

async function clientView(id) {
  const c = await DB.get('clients', id);
  if (!c) { location.hash = '#/'; return; }
  const notes = (await DB.notesFor(id)).sort((a, b) => b.dateTime - a.dateTime);
  const rems = (await DB.all('reminders')).filter(r => r.clientId === id && !r.done).sort((a, b) => a.time - b.time);
  const bits = [c.culturalName, c.pronouns && 'Pronouns: ' + c.pronouns].filter(Boolean);
  app.innerHTML = `${head(c.name, '#/', `<a class="btn small ghost" href="#/client/${id}/edit">Edit</a>`)}
    ${bits.length || c.notes ? `<section class="card">${bits.map(b => `<p><strong>${esc(b)}</strong></p>`).join('')}${c.notes ? `<p>${esc(c.notes)}</p>` : ''}</section>` : ''}
    <div class="actions"><a class="btn" href="#/note/${id}/new">New note</a><button class="btn ghost" id="addrem" type="button">Add reminder</button></div>
    ${rems.length ? `<h2>Reminders</h2><ul class="list">${rems.map(r => `<li class="row live"><div class="grow"><b>${esc(r.title)}</b><span>${fmtDT(r.time)}${r.repeatDaily ? ' · daily' : ''}</span></div><button class="icon-btn" data-rem="${r.id}" aria-label="Delete reminder">${ICON_TRASH}</button></li>`).join('')}</ul>` : ''}
    <h2>Case notes</h2>
    ${notes.length ? `<ul class="list">${notes.map(n => { const first = String(n.general || n.presentingNeed || n.korero || '').split(/\r?\n/).find(Boolean) || ''; return `<li><a href="#/note/${id}/${n.id}"><div class="ntop"><span class="when">${fmtD(n.dateTime)}${n.purpose ? ' · ' + esc(n.purpose) : ''}</span>${pill(n)}</div><span class="snip">${esc(first || '(empty note)')}</span></a></li>`; }).join('')}</ul>` : '<p class="empty">No notes yet. Tap New note to add one.</p>'}`;
  $('#addrem').onclick = async () => { if (await reminderDialog(id, 'Follow up: ' + c.name)) clientView(id); };
  $$('[data-rem]').forEach(b => b.onclick = async () => { await DB.del('reminders', +b.dataset.rem); clientView(id); });
}

let leaveNote = null;
const STEP_PROMPTS = {
  present: 'Who was there?', purpose: 'Why were you visiting?', childSighted: 'Did you see the child?',
  general: 'What happened during the visit?', attachmentParenting: 'How are the caregiver and child together?',
  safetyWellbeing: 'How are the child’s safety and wellbeing?', cfp: 'Anything to note for CFP?',
  services: 'Which services or agencies are involved?', plan: 'What happens next? Each bullet becomes a task in Tasks.',
};
const STEP_LABEL = Object.fromEntries([...HEAD_FIELDS.map(([k, l]) => [k, l]), ...SECTIONS]);

/* ================= Plan bullets become tasks ================= */
const planLines = text => String(text || '').split(/\r?\n/).map(l => l.replace(/^\s*[-•*–]\s+/, '').trim()).filter(Boolean);
const planKey = l => l.toLowerCase().replace(/\s+/g, ' ');
function prunePlanDone(planText, planDone) {
  const keep = new Set(planLines(planText).map(planKey));
  const out = {};
  for (const [k, ts] of Object.entries(planDone || {})) if (keep.has(k) && ts) out[k] = ts;
  return out;
}

async function noteForm(clientId, noteId) {
  const c = await DB.get('clients', clientId);
  if (!c) { location.hash = '#/'; return; }
  const n = noteId ? await DB.get('notes', noteId) : null;
  const legacy = ['presentingNeed', 'korero', 'strengths', 'actions', 'culturalConsiderations', 'followUp'];
  const today = toDateInput(Date.now());
  const vals = { visitDate: n?.visitDate || (n ? toDateInput(n.dateTime) : today) };
  for (const k of FIELD_KEYS) vals[k] = n ? ((k === 'general' && !('general' in n)) ? legacy.map(x => n[x]).filter(Boolean).join('\n') : (n[k] ?? '')) : '';
  if (!n) vals.present = (c.usualPresent ?? ['SW']).join(', ');

  // Numeric id assigned by IndexedDB on first save. putNote() additionally
  // enforces uniqueness on (clientId, visitDate), so even if some caller
  // fires twice, the second write updates the existing row.
  let currentId = n?.id ?? null;
  let deleted = false;
  let chain = Promise.resolve(), saving = null;
  let planDone = { ...(n?.planDone || {}) };
  let mode = n ? 'review' : 'guide', step = 0;
  const extraNames = [];
  const total = FIELD_KEYS.length;

  const build = () => {
    const rec = { ...(n || {}), clientId };
    delete rec.draftTranscript;
    if (currentId != null) rec.id = currentId;
    rec.visitDate = vals.visitDate || today;
    rec.dateTime = new Date(rec.visitDate + 'T12:00:00').getTime();
    for (const k of FIELD_KEYS) rec[k] = (vals[k] || '').trim();
    rec.planDone = prunePlanDone(rec.plan, planDone);
    return rec;
  };
  const learnPresent = async str => {
    const fresh = await DB.get('clients', clientId); if (!fresh) return;
    const usual = fresh.usualPresent ?? ['SW'], known = fresh.knownPresent || [], has = (list, x) => list.some(u => u.toLowerCase() === x.toLowerCase());
    const add = splitNames(str).filter(x => !has(usual, x) && !has(known, x));
    if (add.length) await DB.put('clients', { ...fresh, knownPresent: [...known, ...add] });
  };

  // Single-write save. The whole final state (including planDone) is
  // built before writing; putNote() folds it into the existing row if one
  // already exists for this (clientId, visitDate). No second put.
  const save = (final = false) => {
    if (deleted) return Promise.resolve(null);
    if (final) stopDictation();
    const rec = build();
    if (!FIELD_KEYS.some(k => rec[k])) return Promise.resolve(null);
    if (saving) return saving.then(() => save(final));
    saving = chain.then(async () => {
      if (deleted) return null;
      if (final) await learnPresent(rec.present);
      const { id, rec: stored } = await putNote(rec);
      currentId = id; rec.id = id; planDone = { ...(stored.planDone || {}) };
      const del = $('#delnote'); if (del) del.hidden = false;
      return stored;
    }).finally(() => { saving = null; });
    chain = saving;
    return saving;
  };

  const change = (k, v) => { vals[k] = v; };
  const flush = () => chain;
  const onHide = () => {};

  document.addEventListener('visibilitychange', onHide); window.addEventListener('pagehide', flush);
  leaveNote = () => { document.removeEventListener('visibilitychange', onHide); window.removeEventListener('pagehide', flush); return flush(); };

  const orbHtml = '<button type="button" class="orb" id="orb" data-for="g-in" aria-label="Start talking"><span class="ring"></span><span class="ring r2"></span>' + ICON_MIC + '</button><div class="wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div><p class="orb-cue" aria-hidden="true"><span class="t-off">Tap the mic and just talk</span><span class="t-on">Listening… tap again to stop</span></p>';
  const wire = () => $$('.mic, .orb').forEach(b => b.onclick = () => { if (navigator.vibrate) navigator.vibrate(8); toggleDictation(b, $('#' + b.dataset.for)); });

  const kupuHtml = `<div class="chips kupubar" aria-label="Insert te reo Māori kupu">${KUPU_BAR.map(k => `<button type="button" class="chip kupu" data-kupu="${esc(k)}">${esc(k)}</button>`).join('')}</div>`;
  const fixLastHtml = `<div class="fixlast" id="fixlast" hidden><span>Heard: “<b id="fixlastText"></b>”</span><button type="button" class="btn ghost small" id="fixlastBtn">Fix word</button></div>`;

  function drawGuide() {
    stopDictation();
    const key = FIELD_KEYS[step];
    let body = '';
    if (key === 'present') {
      body = `<div class="pchips" id="pchips"></div>
        <div class="padd"><input id="padd" type="text" autocomplete="off" placeholder="Add someone"><button type="button" class="btn ghost" id="paddbtn">Add</button></div>
        <p class="muted" id="ppreview"></p>
        <button type="button" class="linkbtn" id="premember">Make this the usual group for ${esc(c.name)}</button>`;
    } else if (key === 'childSighted') {
      body = '<div class="bigyn" role="radiogroup" aria-label="Child sighted"><button type="button" role="radio" data-v="Yes">Yes</button><button type="button" role="radio" data-v="No">No</button></div>';
    } else if (key === 'purpose') {
      body = `${orbHtml}<textarea id="g-in" rows="2" data-single placeholder="e.g. first home visit">${esc(vals[key])}</textarea>`;
    } else {
      body = `${orbHtml}<textarea id="g-in" rows="6" placeholder="Your words appear here as you talk. You can also tap here to type or fix them.">${esc(vals[key])}</textarea>
        <label class="switchrow compact"><input type="checkbox" id="polish"${localStorage.getItem('cf_polish') === '0' ? '' : ' checked'}><span>Professional wording</span></label>
        <label class="switchrow compact"><input type="checkbox" id="maoriBoost"${localStorage.getItem('cf_maori_boost') === '1' ? ' checked' : ''}><span>Māori soundalike boost</span></label>`;
    }
    app.innerHTML = `${head('New note', `#/client/${clientId}`)}
      <p class="sub">${esc(c.name)}</p>
      <div class="gprog"><div class="gtext"><strong>Step ${step + 1} of ${total}</strong><span>${STEP_LABEL[key]}</span></div><div class="pbar"><i style="width:${(step + 1) / total * 100}%"></i></div></div>
      <section class="card gstep ${SECTIONS.some(([k]) => k === key) ? 's-' + key : ''}"><h2>${STEP_LABEL[key]}</h2><p class="hint">${STEP_PROMPTS[key]}</p>${body}</section>
      <div class="gnav"><button type="button" class="btn ghost" id="gback">Back</button><button type="button" class="btn" id="gnext"></button></div>
      <button type="button" class="linkbtn" id="greview">Skip to review</button>`;
    const nextBtn = $('#gnext');
    const syncNext = () => { nextBtn.textContent = step === total - 1 ? 'Review' : (vals[key] || '').trim() ? 'Next' : 'Skip'; };
    syncNext();
    $('#gback').onclick = () => { if (step > 0) { step--; drawGuide(); } else location.hash = `#/client/${clientId}`; };
    nextBtn.onclick = () => { if (step < total - 1) { step++; drawGuide(); } else { mode = 'review'; draw(); } };
    $('#greview').onclick = () => { mode = 'review'; draw(); };
    wire();
    const gi = $('#g-in');
    if (gi) {
      gi.addEventListener('input', () => { change(key, gi.value); syncNext(); });
      const grow = () => { gi.style.height = 'auto'; gi.style.height = gi.scrollHeight + 'px'; };
      gi.addEventListener('input', grow); grow(); setTimeout(grow, 0);
    }
    const pol = $('#polish'); if (pol) pol.onchange = e => localStorage.setItem('cf_polish', e.target.checked ? '1' : '0');
    const mb = $('#maoriBoost'); if (mb) mb.onchange = e => localStorage.setItem('cf_maori_boost', e.target.checked ? '1' : '0');
    if (key === 'childSighted') {
      const paint = () => $$('.bigyn button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.v.toLowerCase() === (vals.childSighted || '').trim().toLowerCase())));
      paint();
      $$('.bigyn button').forEach(b => b.onclick = () => { if (navigator.vibrate) navigator.vibrate(8); change('childSighted', (vals.childSighted || '').toLowerCase() === b.dataset.v.toLowerCase() ? '' : b.dataset.v); paint(); syncNext(); });
    }
    if (key === 'present') {
      const sel = new Set(splitNames(vals.present).map(x => x.toLowerCase()));
      const options = () => { const out = []; for (const x of [...(c.usualPresent ?? ['SW']), ...(c.knownPresent || []), ...splitNames(vals.present), ...extraNames]) if (x && !out.some(o => o.toLowerCase() === x.toLowerCase())) out.push(x); return out; };
      const paint = () => {
        const opts = options();
        $('#pchips').innerHTML = opts.map(o => `<button type="button" class="pchip" aria-pressed="${sel.has(o.toLowerCase())}" data-n="${esc(o)}">${esc(o)}</button>`).join('');
        const chosen = opts.filter(o => sel.has(o.toLowerCase()));
        $('#ppreview').textContent = chosen.length ? 'Present: ' + chosen.join(', ') : 'Nobody selected yet.';
        $$('.pchip').forEach(b => b.onclick = () => { const k = b.dataset.n.toLowerCase(); sel.has(k) ? sel.delete(k) : sel.add(k); change('present', options().filter(o => sel.has(o.toLowerCase())).join(', ')); paint(); syncNext(); });
        syncNext();
      };
      const addName = () => {
        const v = $('#padd').value.trim(); if (!v) return;
        if (!options().some(o => o.toLowerCase() === v.toLowerCase())) extraNames.push(v);
        sel.add(v.toLowerCase()); change('present', options().filter(o => sel.has(o.toLowerCase())).join(', ')); $('#padd').value = ''; paint();
      };
      $('#paddbtn').onclick = addName; $('#padd').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addName(); } });
      $('#premember').onclick = async () => {
        const fresh = await DB.get('clients', clientId);
        await DB.put('clients', { ...fresh, usualPresent: splitNames(vals.present) }); c.usualPresent = splitNames(vals.present);
        toast(`Saved. New notes for ${c.name} will start with these people.`);
      };
      paint();
    }
  }

  function drawReview() {
    stopDictation();
    const sect = (k, l, inner, extra = '') => `<div class="sect s-${k}" id="w-${k}"><div class="shead"><label for="f-${k}">${l}</label>${extra}<span class="tick" aria-hidden="true">${ICON_CHECK}</span></div>${inner}${micBtn('f-' + k, 'Dictate ' + l)}</div>`;
    app.innerHTML = `${head('Review note', `#/client/${clientId}`, `<button class="btn small ghost danger-text" id="delnote" type="button"${currentId != null ? '' : ' hidden'}>Delete</button>`)}
      <p class="sub">${esc(c.name)}</p>
      <form id="nf" class="stack">
        <div class="progress" id="prog" role="status"><div class="ptext"><strong id="pcount"></strong><span id="plabel"></span></div><div class="pbar"><i id="pfill"></i></div>
          <div class="chips">${FIELD_KEYS.map(k => `<button type="button" class="chip" data-k="${k}">${ICON_CHECK}${CHIP_LABELS[k]}</button>`).join('')}</div></div>
        ${!n ? '<button type="button" class="btn ghost" id="tosteps">Back to steps</button>' : ''}
        <div class="card kupu-card"><p class="hint" style="margin:0 0 .4rem">Tap a kupu to insert into the active field</p>${kupuHtml}${fixLastHtml}</div>
        <div class="sect"><div class="shead"><label for="f-visitDate">Date</label></div><input id="f-visitDate" type="date" required value="${esc(vals.visitDate)}"></div>
        ${HEAD_FIELDS.map(([k, l, ph]) => sect(k, l, `<input id="f-${k}" type="text" autocomplete="off" placeholder="${ph}" value="${esc(vals[k])}">`, k === 'childSighted' ? '<div class="seg" id="yn" role="radiogroup" aria-label="Child sighted"><button type="button" role="radio" data-v="Yes">Yes</button><button type="button" role="radio" data-v="No">No</button></div>' : '')).join('')}
        ${SECTIONS.map(([k, l]) => sect(k, l, `<textarea id="f-${k}" rows="4" placeholder="One point per line. Each line becomes a bullet.">${esc(bulletise(vals[k]))}</textarea>`)).join('')}
        <button class="btn" type="submit">Save note</button>
        <div class="actions"><button type="button" class="btn ghost" id="wordbtn">Save as Word</button><button type="button" class="btn ghost" id="sendbtn">Send to my email</button></div>
      </form>`;
    const refresh = () => {
      let done = 0;
      for (const k of FIELD_KEYS) {
        const ok = (vals[k] || '').trim() !== ''; if (ok) done++;
        $('#w-' + k).classList.toggle('filled', ok); $(`.chip[data-k="${k}"]`).classList.toggle('done', ok);
      }
      $('#pcount').textContent = `${done} of ${total}`;
      $('#plabel').textContent = done === total ? 'Complete, ready to send' : 'sections filled';
      $('#pfill').style.width = (done / total * 100) + '%';
      $('#prog').classList.toggle('complete', done === total);
      const yn = (vals.childSighted || '').trim().toLowerCase();
      $$('#yn button').forEach(b => b.setAttribute('aria-checked', String(b.dataset.v.toLowerCase() === yn)));
    };
    $('#nf').addEventListener('input', e => {
      const id = e.target.id || '';
      if (id === 'f-visitDate') change('visitDate', e.target.value);
      else if (id.startsWith('f-') && e.target.tagName === 'TEXTAREA' && SECTIONS.some(([sk]) => 'f-' + sk === id)) {
        const ta = e.target, raw = ta.value, caret = ta.selectionStart ?? raw.length;
        const lines = raw.split(/\r?\n/); let pos = 0, li = 0;
        while (li < lines.length - 1 && pos + lines[li].length + 1 <= caret) { pos += lines[li].length + 1; li++; }
        const col = caret - pos;
        const nl = raw.split(/\r?\n/).map(l => { const b = l.replace(BULLET_MARK_RE, '').trimEnd(); return b ? '• ' + b : ''; });
        const pretty = nl.join('\n');
        if (pretty !== raw) {
          const newCol = nl[li] ? Math.max(2, col + (nl[li].length - lines[li].length)) : 0;
          ta.value = pretty;
          let np = 0; for (let i = 0; i < li; i++) np += nl[i].length + 1;
          try { ta.setSelectionRange(np + newCol, np + newCol); } catch { /* ignore */ }
        }
        change(id.slice(2), unbullet(pretty));
      }
      else if (id.startsWith('f-')) change(id.slice(2), e.target.value);
      refresh();
    });
    $$('.chip').forEach(ch => ch.onclick = () => {
      $('#w-' + ch.dataset.k).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
      $('#f-' + ch.dataset.k).focus({ preventScroll: true });
    });
    $$('#yn button').forEach(b => b.onclick = () => {
      if (navigator.vibrate) navigator.vibrate(8);
      const el = $('#f-childSighted'); el.value = el.value.trim().toLowerCase() === b.dataset.v.toLowerCase() ? '' : b.dataset.v;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    wire(); refresh();
    let activeField = $('#f-general');
    $('#nf').addEventListener('focusin', e => {
      if (e.target.matches('textarea, input[type="text"]')) activeField = e.target;
    });
    $$('[data-kupu]').forEach(b => b.onclick = () => insertAtCursor(activeField, b.dataset.kupu));
    const flb = $('#fixlastBtn');
    if (flb) flb.onclick = () => { if (lastDictation?.raw) fixWordDialog(lastDictation.raw, lastDictation.ta || activeField); };
    const ts = $('#tosteps'); if (ts) ts.onclick = () => { mode = 'guide'; step = 0; draw(); };
    $('#nf').onsubmit = async e => { e.preventDefault(); await save(true); location.hash = `#/client/${clientId}`; };
    $('#wordbtn').onclick = async () => {
      const rec = await save(true); if (!rec) return;
      download(docxName(rec, c), buildDocx(rec), DOCX_MIME); toast('Saved as Word in your Downloads.');
    };
    $('#sendbtn').onclick = async () => { const rec = await save(true); if (rec) await sendWord(rec, c); };
    $('#delnote').onclick = async () => {
      if (!currentId) return;
      if (!await confirmBox('Delete this note? This can’t be undone.')) return;
      deleted = true;
      await chain; await DB.del('notes', currentId);
      location.hash = `#/client/${clientId}`;
    };
  }
  const draw = () => mode === 'guide' ? drawGuide() : drawReview();
  draw();
}

async function remindersView() {
  const rs = await DB.all('reminders');
  const names = Object.fromEntries((await DB.all('clients')).map(c => [c.id, c.name]));
  rs.sort((a, b) => (a.done - b.done) || (a.time - b.time));
  app.innerHTML = `<header class="hero"><h1>Reminders</h1><p>${cloudConfigured() ? 'Push alerts while Case Flow is closed work after you sign in, sync, and enable push in Settings.' : 'Sign-in and cloud push setup are needed for alerts while Case Flow is closed.'} While it is open, reminders alert here.</p></header>
    <button class="btn" id="newrem" type="button">New reminder</button>
    ${rs.length ? `<ul class="list" style="margin-top:1rem">${rs.map(r => `<li class="row ${r.done ? '' : 'live'}"><div class="grow"><b>${esc(r.title)}</b><span>${fmtDT(r.time)}${r.repeatDaily ? ' · daily' : r.done ? ' · done' : ''}<br>${esc(names[r.clientId] || 'General')}</span></div>
      <button class="icon-btn" data-rem="${r.id}" aria-label="Delete reminder">${ICON_TRASH}</button></li>`).join('')}</ul>` : '<p class="empty">No reminders yet. Add one for paperwork or a client follow-up.</p>'}`;
  $('#newrem').onclick = async () => { if (await reminderDialog(0, '')) remindersView(); };
  $$('[data-rem]').forEach(b => b.onclick = async () => { await DB.del('reminders', +b.dataset.rem); remindersView(); });
}

async function settingsView() {
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';
  const isLight = document.documentElement.dataset.theme === 'light';
  const unlocked = getUnlockedThemes();
  const allUnlocked = allThemesUnlocked();
  const hasCustomBg = !!(customBgCache || await ASSETS.get('customBg'));
  if (hasCustomBg && !customBgCache) customBgCache = await ASSETS.get('customBg');
  const cloudSection = !cloudConfigured()
    ? '<section class="section card"><h2 style="margin-top:0">Email login and cloud sync</h2><p class="hint">Supabase setup is needed before you can sign in. Follow SUPABASE-SETUP.md, then add the project URL and public key to supabase-config.js.</p></section>'
    : cloudUser
      ? `<section class="section card"><h2 style="margin-top:0">Email login and cloud sync</h2><p class="hint">Signed in as ${esc(cloudUser.email || 'your account')}. Notes and reminders sync to this account.</p><div class="actions"><button class="btn" id="syncnow" type="button">Sync now</button>${window.CASEFLOW_SUPABASE?.vapidPublicKey ? '<button class="btn ghost" id="pushon" type="button">Enable push reminders</button>' : '<span class="hint">Add the VAPID public key in supabase-config.js after setup to enable push.</span>'}<button class="btn ghost" id="signout" type="button">Sign out</button></div><p class="hint" id="cloudstatus" role="status"></p></section>`
      : '<section class="section card"><h2 style="margin-top:0">Email login and cloud sync</h2><p class="hint">Sign in on each device to sync notes and reminders. Your existing device data will be merged into this account on first sync.</p><label for="cloudemail">Email</label><input id="cloudemail" type="email" autocomplete="email"><label for="cloudpass" style="margin-top:.6rem">Password</label><input id="cloudpass" type="password" autocomplete="current-password"><div class="actions"><button class="btn" id="cloudlogin" type="button">Sign in</button><button class="btn ghost" id="cloudsignup" type="button">Create account</button></div><p class="hint" id="cloudstatus" role="status"></p></section>';
  app.innerHTML = `<header class="hero"><h1>Settings</h1></header>
    <section class="section card"><h2 style="margin-top:0">Appearance</h2>
      <p class="hint">Defaults to dark appearance. Choose what feels comfortable on this device.</p>
      <label class="switchrow compact theme-switch"><input id="themeToggle" type="checkbox" role="switch" aria-label="Use light appearance" ${isLight ? 'checked' : ''}><span>Light appearance <small id="themeName">${isLight ? 'On' : 'Off · dark appearance active'}</small></span></label></section>
    <section class="section card"><h2 style="margin-top:0">Theme backgrounds</h2>
      <p class="hint">${allUnlocked ? 'All 7 weekday themes unlocked! Auto daily changes and Custom backgrounds are available.' : `Open Case Flow on each weekday to unlock its background (${unlocked.length}/7 unlocked). Unlock all 7 to enable Auto daily changes and Custom backgrounds.`}</p>
      <div id="themegrid" class="theme-grid">
        <button type="button" class="theme-tile" data-pick="default" aria-pressed="false">
          <span class="theme-preview theme-plain">Default</span>
          <small>Plain ${isLight ? 'light' : 'dark'}</small>
        </button>
        <button type="button" class="theme-tile${allUnlocked ? '' : ' locked-tile'}" data-pick="auto" aria-pressed="false">
          <span class="theme-preview" style="background:linear-gradient(135deg,${AROHA_CENTRES.map(c => c.color).join(',')})">${allUnlocked ? 'Auto' : '🔒 Auto'}</span>
          <small>${allUnlocked ? 'Changes daily' : `Unlock 7/7 (${unlocked.length}/7)`}</small>
        </button>
        <button type="button" class="theme-tile${allUnlocked ? '' : ' locked-tile'}" data-pick="custom" aria-pressed="false">
          ${allUnlocked && customBgCache
            ? `<img src="${customBgCache}" alt="" class="theme-preview-img"><small>Custom · tap to use</small>`
            : `<span class="theme-preview theme-custom">${allUnlocked ? '+ Custom' : '🔒 Custom'}</span><small>${allUnlocked ? 'Your photo/GIF' : `Unlock 7/7 (${unlocked.length}/7)`}</small>`}
        </button>
        ${AROHA_CENTRES.map(c => {
          const isUnl = unlocked.includes(c.key);
          return `<button type="button" class="theme-tile${isUnl ? '' : ' locked-tile'}" data-pick="${c.key}" aria-pressed="false">
            <img src="https://qwintzbeatz.github.io/AROHA/${c.gif}" alt="" loading="lazy" class="theme-preview-img">
            <small>${isUnl ? '' : '🔒 '}${esc(c.day)} · ${esc(c.name.replace('Third eye · ', ''))}</small>
          </button>`;
        }).join('')}
      </div>
      ${allUnlocked ? `<div class="actions" style="margin-top:.75rem"><button type="button" class="btn ghost small" id="pickCustomBg">${customBgCache ? 'Change custom background' : 'Upload custom photo/GIF'}</button>${customBgCache ? '<button type="button" class="btn ghost small danger-text" id="clearCustomBg">Remove custom</button>' : ''}<input id="customBgFile" type="file" accept="image/*" hidden></div>` : ''}
    </section>
          <section class="section card"><h2 style="margin-top:0">Dictation</h2>
      <label class="switchrow compact"><input id="bulletSound" type="checkbox" ${localStorage.getItem('cf_bullet_sound') === '0' ? '' : 'checked'}><span>Tick sound when a bullet is added</span></label>
      <label class="switchrow compact"><input id="planTasks" type="checkbox" ${localStorage.getItem('cf_plan_tasks') === '0' ? '' : 'checked'}><span>Show Plan bullets in Tasks</span></label>
      <label class="switchrow compact"><input id="maoriBoostSetting" type="checkbox" ${localStorage.getItem('cf_maori_boost') === '1' ? 'checked' : ''}><span>Māori soundalike boost (aggressive voice fixes)</span></label>
      <div style="margin-top:.9rem;padding-top:.8rem;border-top:1px solid var(--line)">
        <h3 style="margin:0 0 .35rem;font-size:1rem">Māori kupu &amp; custom word fixes</h3>
        <p class="hint">Built-in rules format your abbreviations (AOD, CAMHS, MOC, FOC, F/U, etc.) and common te reo Māori kupu. Add extra fixes below for local iwi, marae, hapū, or words speech recognition mishears.</p>
        <div style="display:flex;gap:.5rem;flex-wrap:wrap;margin-bottom:.6rem">
          <input id="cwFrom" type="text" autocomplete="off" placeholder="Heard as (e.g. far now)" style="flex:1 1 9rem">
          <input id="cwTo" type="text" autocomplete="off" placeholder="Replace with (e.g. whānau)" style="flex:1 1 9rem">
          <button class="btn ghost small" id="cwAdd" type="button" style="margin-top:0">Add</button>
        </div>
        <ul class="list" id="cwList"></ul>
      </div></section>
    <section class="section card"><h2 style="margin-top:0">Screen lock</h2>
      <p class="hint">${hasPin() ? 'A PIN is set. Case Flow locks after a minute in the background.' : 'Add a PIN so nobody can open your notes if they pick up your phone. It’s a screen lock, not encryption.'}</p>
      <button class="btn ghost" id="setpin" type="button">${hasPin() ? 'Change PIN' : 'Set a PIN'}</button>
      ${hasPin() ? '<button class="btn ghost danger-text" id="rmpin" type="button">Remove PIN</button>' : ''}</section>
    ${cloudSection}
    <section class="section card"><h2 style="margin-top:0">Notifications</h2>
      <p class="hint">${perm === 'granted' ? 'Device notifications are allowed.' : perm === 'denied' ? 'Notifications are blocked. Allow them in your browser’s site settings.' : perm === 'unsupported' ? 'This browser doesn’t support notifications. On iPhone, add Case Flow to your Home Screen first.' : 'Allow push reminders from your signed-in account so they can arrive when Case Flow is closed.'}</p>
      ${perm === 'default' && !cloudUser ? '<p class="hint">Sign in first, then enable push from the account section above.</p>' : ''}</section>
    <section class="section card"><h2 style="margin-top:0">Send notes to</h2>
      <p class="hint">Your email address. It stays on this phone. When you tap Send to my email, it’s copied so you can paste it into the To box.</p>
      <input id="mail" type="email" autocomplete="email" aria-label="Your email address" value="${esc(localStorage.getItem('cf_email') || '')}">
      <button class="btn ghost" id="savemail" type="button">Save email</button></section>
    <section class="section card"><h2 style="margin-top:0">Backup</h2>
      <p class="hint">${cloudUser ? 'Cloud sync keeps clients, notes, and reminders in your account. A separate export is still useful as a backup.' : 'Your data lives only on this device. If you clear browser data or change phones it’s gone, so export a backup regularly.'} The backup file is not encrypted, so store it somewhere private.</p>
      <button class="btn ghost" id="export" type="button">Export backup</button>
      <button class="btn ghost" id="import" type="button">Restore from backup</button><input id="file" type="file" accept="application/json,.json" hidden></section>`;
  const paintThemePick = () => {
    const cur = getActiveThemeChoice();
    $$('#themegrid [data-pick]').forEach(b => {
      const on = b.dataset.pick === cur, c = AROHA_CENTRES.find(x => x.key === b.dataset.pick);
      b.setAttribute('aria-pressed', String(on));
      b.style.borderColor = on ? (c ? c.color : 'var(--day-color, currentColor)') : 'transparent';
    });
  };
  $$('#themegrid [data-pick]').forEach(b => b.onclick = async () => {
    const pick = b.dataset.pick;
    if (pick === 'auto' && !allThemesUnlocked()) { toast(`Unlock all 7 weekday themes first (${getUnlockedThemes().length}/7).`); return; }
    if (pick === 'custom') {
      if (!allThemesUnlocked()) { toast(`Unlock all 7 weekday themes first (${getUnlockedThemes().length}/7).`); return; }
      if (!customBgCache && !(await ASSETS.get('customBg'))) { $('#customBgFile')?.click(); return; }
    }
    const centre = AROHA_CENTRES.find(x => x.key === pick);
    if (centre && !getUnlockedThemes().includes(pick)) {
      toast(`Open Case Flow on ${centre.day} to unlock ${centre.name}.`);
      return;
    }
    if (pick === 'default') localStorage.removeItem('cf_day_theme');
    else localStorage.setItem('cf_day_theme', pick);
    await applyDailyColor(); paintThemePick();
    toast(pick === 'default' ? 'Using plain default appearance.' : pick === 'auto' ? 'Theme will change daily.' : pick === 'custom' ? 'Custom background applied.' : 'Theme saved.');
  });
  if (allUnlocked) {
    $('#pickCustomBg').onclick = () => $('#customBgFile').click();
    $('#customBgFile').onchange = e => {
      const f = e.target.files[0]; if (!f) return;
      if (f.size > 6 * 1024 * 1024) { toast('Choose an image or GIF under 6 MB.'); return; }
      const r = new FileReader();
      r.onload = async () => {
        customBgCache = String(r.result || '');
        await ASSETS.put('customBg', customBgCache);
        localStorage.setItem('cf_day_theme', 'custom');
        await applyDailyColor();
        toast('Custom background saved.');
        settingsView();
      };
      r.readAsDataURL(f);
    };
    const clearBtn = $('#clearCustomBg');
    if (clearBtn) clearBtn.onclick = async () => {
      customBgCache = '';
      await ASSETS.del('customBg');
      if (localStorage.getItem('cf_day_theme') === 'custom') localStorage.removeItem('cf_day_theme');
      await applyDailyColor();
      toast('Custom background removed.');
      settingsView();
    };
  }
  paintThemePick();
  $('#bulletSound').onchange = e => localStorage.setItem('cf_bullet_sound', e.target.checked ? '1' : '0');
  $('#planTasks').onchange = e => localStorage.setItem('cf_plan_tasks', e.target.checked ? '1' : '0');
  $('#maoriBoostSetting').onchange = e => localStorage.setItem('cf_maori_boost', e.target.checked ? '1' : '0');
  const paintCustomWords = () => {
    const words = getCustomWords();
    $('#cwList').innerHTML = words.map((w, i) => `<li class="row"><div class="grow"><b>${esc(w.from)} → ${esc(w.to)}</b></div><button class="icon-btn" type="button" data-cw="${i}" aria-label="Remove fix">${ICON_TRASH}</button></li>`).join('');
    $$('[data-cw]').forEach(b => b.onclick = () => {
      const next = getCustomWords(); next.splice(+b.dataset.cw, 1); saveCustomWords(next); paintCustomWords();
    });
  };
  const addCustomWord = () => {
    const from = $('#cwFrom').value.trim(), to = $('#cwTo').value.trim();
    if (!from || !to) { toast('Enter both the misheard phrase and its replacement.'); return; }
    const next = getCustomWords().filter(w => w.from.toLowerCase() !== from.toLowerCase());
    next.push({ from, to }); saveCustomWords(next);
    $('#cwFrom').value = ''; $('#cwTo').value = ''; paintCustomWords(); toast('Word fix saved.');
  };
  $('#cwAdd').onclick = addCustomWord;
  $('#cwTo').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addCustomWord(); } });
  paintCustomWords();
  $('#themeToggle').onchange = e => {
    const selected = applyTheme(e.target.checked ? 'light' : 'dark');
    localStorage.setItem('cf_theme', selected);
    $('#themeName').textContent = selected === 'light' ? 'On' : 'Off · dark appearance active';
  };
  $('#setpin').onclick = async () => { const p = await pinDialog(); if (p) { await setPin(p); toast('PIN saved.'); settingsView(); } };
  if (hasPin()) $('#rmpin').onclick = async () => { if (await confirmBox('Remove the PIN lock?', 'Remove')) { localStorage.removeItem(PIN_KEY); settingsView(); } };
  if (cloudConfigured() && !cloudUser) {
    const submitAuth = async mode => {
      const email = $('#cloudemail').value.trim(), password = $('#cloudpass').value;
      const status = $('#cloudstatus'); if (!email || !password) { status.textContent = 'Enter your email and password.'; return; }
      status.textContent = mode === 'signup' ? 'Creating account…' : 'Signing in…';
      let result;
      try { result = mode === 'signup' ? await cloud.auth.signUp({ email, password }) : await cloud.auth.signInWithPassword({ email, password }); }
      catch (e) { status.textContent = e.message || 'Could not connect to Supabase.'; return; }
      if (result.error) { status.textContent = result.error.message; return; }
      if (mode === 'signup' && !result.data.session) { status.textContent = 'Check your email to confirm the account, then sign in here.'; return; }
      cloudUser = result.data.user;
      let syncError = '';
      try { await syncCloud({ quiet: true }); } catch (e) { syncError = e.message || 'Could not sync yet.'; }
      unlockTodayTheme();
      settingsView(); if (syncError) $('#cloudstatus').textContent = `Signed in, but sync failed: ${syncError}`;
    };
    $('#cloudlogin').onclick = () => submitAuth('login');
    $('#cloudsignup').onclick = () => submitAuth('signup');
  }
  if (cloudUser) {
    $('#syncnow').onclick = async () => { $('#cloudstatus').textContent = 'Syncing…'; try { await syncCloud(); $('#cloudstatus').textContent = 'Synced.'; } catch (e) { $('#cloudstatus').textContent = e.message || 'Sync failed.'; } };
    const pushButton = $('#pushon'); if (pushButton) pushButton.onclick = async () => { try { await registerPushSubscription({ ask: true }); toast('Push reminders are enabled on this device.'); } catch (e) { toast(e.message || 'Could not enable push reminders.'); } };
    $('#signout').onclick = async () => {
      try {
        const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
        if (sub) { await cloud.from('push_subscriptions').delete().eq('user_id', cloudUser.id).eq('endpoint', sub.endpoint); await sub.unsubscribe(); }
      } catch { /* signing out must still work if push is unavailable */ }
      await cloud.auth.signOut(); cloudUser = null; settingsView();
    };
  }
  $('#savemail').onclick = () => { localStorage.setItem('cf_email', $('#mail').value.trim()); toast('Email saved.'); };
  $('#export').onclick = async () => {
    const data = {
      app: 'case-flow', version: 1, exportedAt: new Date().toISOString(),
      clients: await DB.all('clients'), notes: await DB.all('notes'), reminders: await DB.all('reminders'),
      tasks: getManualTasks(), customWords: getCustomWords(),
      unlockedThemes: getUnlockedThemes(), dayTheme: localStorage.getItem('cf_day_theme') || 'default',
    };
    download(`case-flow-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data), 'application/json');
  };
  $('#import').onclick = () => $('#file').click();
  $('#file').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (d.app !== 'case-flow' || !Array.isArray(d.clients)) throw new Error('bad');
      if (!await confirmBox('Replace everything in Case Flow with this backup?', 'Replace')) return;
      for (const s of ['clients', 'notes', 'reminders']) { await DB.clear(s); for (const o of d[s] || []) await DB.put(s, o); }
      if (Array.isArray(d.tasks)) saveManualTasks(d.tasks); else localStorage.removeItem(TASKS_KEY);
      if (Array.isArray(d.customWords)) saveCustomWords(d.customWords); else localStorage.removeItem(CUSTOM_WORDS_KEY);
      if (Array.isArray(d.unlockedThemes)) saveUnlockedThemes(d.unlockedThemes); else localStorage.removeItem(UNLOCKED_THEMES_KEY);
      if (d.dayTheme && d.dayTheme !== 'default') localStorage.setItem('cf_day_theme', d.dayTheme); else localStorage.removeItem('cf_day_theme');
      await applyDailyColor();
      toast('Backup restored.'); location.hash = '#/';
    } catch { toast('That file isn’t a Case Flow backup.'); }
  };
}

/* ================= Daily theme unlocks & backgrounds ================= */
const UNLOCKED_THEMES_KEY = 'cf_unlocked_themes';
let customBgCache = '';
const AROHA_CENTRES = [
  { key: 'sacral', day: 'Monday', name: 'Creativity', color: '#c9803d', gif: 'golden_meditation_loop.gif', focus: 'Feeling, connection, and making space for creative energy.' },
  { key: 'solar', day: 'Tuesday', name: 'Agency', color: '#d3ab3f', gif: 'golden_hex_loop.gif', focus: 'Confidence, choice, and taking purposeful action.' },
  { key: 'throat', day: 'Wednesday', name: 'Expression', color: '#3f7ea8', gif: 'blue_loop.gif', focus: 'Listening, speaking clearly, and sharing what matters.' },
  { key: 'eye', day: 'Thursday', name: 'Third eye · Perspective', color: '#5a5aa0', gif: 'violet_loop.gif', focus: 'Reflection, insight, and seeing the wider picture.' },
  { key: 'heart', day: 'Friday', name: 'Connection', color: '#4f8f6b', gif: 'green_heart_loop.gif', focus: 'Care, compassion, and relationships.' },
  { key: 'root', day: 'Saturday', name: 'Foundation', color: '#b8443a', gif: 'meditation_loop.gif', focus: 'Grounding, safety, and the things that help us feel steady.' },
  { key: 'crown', day: 'Sunday', name: 'Crown', color: '#8a5aa8', gif: 'lavender_loop.gif', focus: 'Purpose, belonging, and connection to something larger.' },
];
const VALID_THEME_KEYS = new Set(AROHA_CENTRES.map(c => c.key));
function getUnlockedThemes() {
  try {
    const arr = JSON.parse(localStorage.getItem(UNLOCKED_THEMES_KEY) || '[]');
    return Array.isArray(arr) ? [...new Set(arr.filter(k => VALID_THEME_KEYS.has(k)))] : [];
  } catch { return []; }
}
function saveUnlockedThemes(list) {
  localStorage.setItem(UNLOCKED_THEMES_KEY, JSON.stringify([...new Set(list.filter(k => VALID_THEME_KEYS.has(k)))]));
}
const allThemesUnlocked = () => getUnlockedThemes().length >= AROHA_CENTRES.length;
function todayCentre() {
  const dayName = new Intl.DateTimeFormat('en-NZ', { weekday: 'long' }).format(new Date());
  return AROHA_CENTRES.find(c => c.day === dayName);
}
function unlockTodayTheme({ quiet = false } = {}) {
  const centre = todayCentre();
  if (!centre) return false;
  const unlocked = getUnlockedThemes();
  if (unlocked.includes(centre.key)) return false;
  const next = [...unlocked, centre.key];
  saveUnlockedThemes(next);
  if (!quiet) {
    toast(next.length >= AROHA_CENTRES.length
      ? `Unlocked ${centre.day} (${centre.name}) — all 7 unlocked! Auto & Custom themes are ready in Settings.`
      : `Unlocked today’s theme: ${centre.day} · ${centre.name} (${next.length}/7).`);
  }
  return true;
}
function getActiveThemeChoice() {
  const raw = localStorage.getItem('cf_day_theme') || 'default';
  if (raw === 'default') return 'default';
  if (raw === 'auto' || raw === 'custom') return allThemesUnlocked() ? raw : 'default';
  return getUnlockedThemes().includes(raw) ? raw : 'default';
}
async function applyDailyColor() {
  const choice = getActiveThemeChoice();
  const root = document.documentElement;
  if (choice === 'default') {
    const changed = root.dataset.dayColor !== 'default';
    root.dataset.dayColor = 'default';
    root.style.setProperty('--day-color', '#cf9d4e');
    root.style.setProperty('--day-gif', 'none');
    return changed;
  }
  if (choice === 'custom') {
    if (!customBgCache) customBgCache = await ASSETS.get('customBg') || '';
    if (!customBgCache) {
      root.dataset.dayColor = 'default';
      root.style.setProperty('--day-color', '#cf9d4e');
      root.style.setProperty('--day-gif', 'none');
      return false;
    }
    const changed = root.dataset.dayColor !== 'custom';
    root.dataset.dayColor = 'custom';
    root.style.setProperty('--day-color', '#cf9d4e');
    root.style.setProperty('--day-gif', `url("${customBgCache}")`);
    return changed;
  }
  const centre = choice === 'auto' ? todayCentre() : AROHA_CENTRES.find(c => c.key === choice);
  if (!centre) return false;
  const changed = root.dataset.dayColor !== centre.key;
  root.dataset.dayColor = centre.key;
  root.style.setProperty('--day-color', centre.color);
  root.style.setProperty('--day-gif', `url("https://qwintzbeatz.github.io/AROHA/${centre.gif}")`);
  return changed;
}
applyDailyColor();

/* ================= Follow-up Task Manager ================= */
const FOLLOW_UP_DAYS = 14;
const TASKS_KEY = 'cf_tasks';
let taskFilter = 'todo';
let taskClientFilter = 'all';
function getManualTasks() {
  try {
    const list = JSON.parse(localStorage.getItem(TASKS_KEY) || '[]');
    return Array.isArray(list) ? list.filter(t => t && t.id && typeof t.title === 'string' && t.title.trim()) : [];
  } catch { return []; }
}
function saveManualTasks(list) { localStorage.setItem(TASKS_KEY, JSON.stringify(list)); }
function agoText(ms) {
  const d = Math.floor((Date.now() - ms) / 86400000);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 14 ? `${d} days ago` : `${Math.floor(d / 7)} weeks ago`;
}
function fmtDue(dateStr) {
  if (!dateStr) return { label: '', overdue: false };
  const todayStr = toDateInput(Date.now());
  const d = new Date(dateStr + 'T12:00:00');
  const label = dateStr === todayStr ? 'Due today' : 'Due ' + d.toLocaleDateString('en-NZ', { weekday: 'short', day: 'numeric', month: 'short' });
  return { label, overdue: dateStr <= todayStr };
}
function taskDialog(clients, defaultClientId = 0) {
  return new Promise(res => {
    const sorted = [...clients].sort((a, b) => a.name.localeCompare(b.name));
    const d = openDialog(`<form method="dialog"><h2>New follow-up task</h2>
      <label for="tkTitle">What needs doing</label>
      <div class="voicefield">
        <input id="tkTitle" type="text" autocomplete="off" placeholder="e.g. Call MOC to confirm FGC" required>
        ${micBtn('tkTitle', 'Dictate task')}
      </div>
      <label for="tkClient" style="margin-top:.7rem">Client</label>
      <select id="tkClient" class="tselect">
        <option value="0"${defaultClientId === 0 ? ' selected' : ''}>General (no client)</option>
        ${sorted.map(c => `<option value="${c.id}"${c.id === defaultClientId ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}
      </select>
      <label for="tkDue" style="margin-top:.7rem">Due date (optional)</label>
      <input id="tkDue" type="date">
      <p class="err" id="tkErr"></p>
      <div class="row"><button class="btn ghost" value="cancel">Cancel</button><button class="btn" value="ok">Add task</button></div></form>`);
    $$('.mic', d).forEach(b => b.onclick = () => toggleDictation(b, $('#' + b.dataset.for)));
    $('form', d).addEventListener('submit', e => {
      if (e.submitter && e.submitter.value === 'cancel') return;
      const title = $('#tkTitle').value.trim();
      if (!title) { e.preventDefault(); $('#tkErr').textContent = 'Enter a task first.'; return; }
      d.dataset.task = JSON.stringify({
        id: crypto.randomUUID(),
        title,
        clientId: Number($('#tkClient').value) || 0,
        dueDate: $('#tkDue').value || '',
        createdAt: Date.now(),
        doneAt: 0,
      });
    });
    d.onclose = () => {
      stopDictation();
      if (d.returnValue !== 'ok' || !d.dataset.task) return res(false);
      const list = getManualTasks();
      list.unshift(JSON.parse(d.dataset.task));
      saveManualTasks(list);
      res(true);
    };
  });
}
async function tasksView() {
  const now = new Date(), nowMs = now.getTime();
  const [clients, notes] = await Promise.all([DB.all('clients'), DB.all('notes')]);
  const byId = Object.fromEntries(clients.map(c => [c.id, c]));
  const showPlanTasks = localStorage.getItem('cf_plan_tasks') !== '0';

  const allTasks = [];
  if (showPlanTasks) {
    const sortedNotes = [...notes].filter(n => byId[n.clientId] && n.plan).sort((a, b) => b.dateTime - a.dateTime);
    for (const n of sortedNotes) {
      for (const line of planLines(n.plan)) {
        const key = planKey(line);
        const doneAt = Number(n.planDone?.[key] || 0);
        allTasks.push({
          kind: 'plan', noteId: n.id, clientId: n.clientId,
          clientName: byId[n.clientId].name, dateTime: n.dateTime,
          dueDate: '', title: line, key, doneAt,
        });
      }
    }
  }
  for (const t of getManualTasks()) {
    const cid = byId[t.clientId] ? t.clientId : 0;
    allTasks.push({
      kind: 'manual', taskId: t.id, clientId: cid,
      clientName: cid ? byId[cid].name : 'General', dateTime: t.createdAt,
      dueDate: t.dueDate || '', title: t.title, doneAt: Number(t.doneAt || 0),
    });
  }

  const lastNote = {};
  for (const n of notes) if (!lastNote[n.clientId] || n.dateTime > lastNote[n.clientId]) lastNote[n.clientId] = n.dateTime;
  const follow = clients
    .filter(c => !lastNote[c.id] || nowMs - lastNote[c.id] > FOLLOW_UP_DAYS * 86400000)
    .sort((a, b) => (lastNote[a.id] ? 0 : 1) - (lastNote[b.id] ? 0 : 1) || (lastNote[a.id] || 0) - (lastNote[b.id] || 0) || a.name.localeCompare(b.name));

  const openAll = allTasks.filter(t => !t.doneAt);
  const doneAll = allTasks.filter(t => !!t.doneAt).sort((a, b) => b.doneAt - a.doneAt);

  const clientIdsInTasks = [...new Set(allTasks.map(t => String(t.clientId)))];
  if (taskClientFilter !== 'all' && !clientIdsInTasks.includes(taskClientFilter)) taskClientFilter = 'all';
  const matchClient = t => taskClientFilter === 'all' || String(t.clientId) === taskClientFilter;
  const openTasks = openAll.filter(matchClient);
  const doneTasks = doneAll.filter(matchClient);

  const renderTaskRow = (t, showClientInMeta = false) => {
    const due = fmtDue(t.dueDate);
    const metaBits = [];
    if (showClientInMeta) metaBits.push(t.clientName);
    if (t.doneAt) metaBits.push(`Done ${agoText(t.doneAt)}`);
    else if (due.label) metaBits.push(`<span class="${due.overdue ? 'due-warn' : ''}">${esc(due.label)}</span>`);
    if (t.kind === 'plan') metaBits.push(`From Plan · ${fmtD(t.dateTime)}`);
    const body = t.kind === 'plan'
      ? `<a class="grow" href="#/note/${t.clientId}/${t.noteId}" style="color:inherit;text-decoration:none"><b>${esc(t.title)}</b><span>${metaBits.join(' · ')}</span></a>`
      : `<div class="grow"><b>${esc(t.title)}</b><span>${metaBits.join(' · ') || 'Follow-up task'}</span></div>`;
    const delBtn = t.kind === 'manual'
      ? `<button type="button" class="icon-btn" data-del-task="${esc(t.taskId)}" aria-label="Delete task">${ICON_TRASH}</button>`
      : '';
    return `<li class="row task-row ${t.doneAt ? 'done' : 'live'}">
      <button type="button" class="task-check" role="checkbox" aria-checked="${t.doneAt ? 'true' : 'false'}"
        data-kind="${t.kind}" ${t.kind === 'plan' ? `data-note="${t.noteId}" data-key="${esc(t.key)}"` : `data-task="${esc(t.taskId)}"`}
        aria-label="${esc((t.doneAt ? 'Mark incomplete: ' : 'Mark complete: ') + t.title)}">${ICON_CHECK}</button>
      ${body}${delBtn}
    </li>`;
  };

  let listHtml = '';
  if (taskFilter === 'todo') {
    if (!openTasks.length) {
      listHtml = `<p class="empty">${openAll.length ? 'No open tasks for this client.' : 'No open follow-up tasks. Add one above or add bullets to a note’s Plan section.'}</p>`;
    } else {
      const groups = new Map();
      for (const t of openTasks) {
        const gid = String(t.clientId);
        if (!groups.has(gid)) groups.set(gid, { clientId: t.clientId, clientName: t.clientName, items: [] });
        groups.get(gid).items.push(t);
      }
      const sortedGroups = [...groups.values()].sort((a, b) => {
        if (a.clientId === 0) return 1;
        if (b.clientId === 0) return -1;
        const aOver = !lastNote[a.clientId] || nowMs - lastNote[a.clientId] > FOLLOW_UP_DAYS * 86400000 ? 0 : 1;
        const bOver = !lastNote[b.clientId] || nowMs - lastNote[b.clientId] > FOLLOW_UP_DAYS * 86400000 ? 0 : 1;
        return aOver - bOver || a.clientName.localeCompare(b.clientName);
      });
      for (const g of sortedGroups) {
        g.items.sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999') || b.dateTime - a.dateTime);
      }
      listHtml = sortedGroups.map(g => {
        const cid = g.clientId;
        const last = cid ? lastNote[cid] : 0;
        const overdue = cid && (!last || nowMs - last > FOLLOW_UP_DAYS * 86400000);
        const sub = !cid ? 'Not linked to a client' : last ? `Last note ${agoText(last)}` : 'No notes yet';
        const header = cid
          ? `<div class="tgroup-head"><a href="#/client/${cid}" class="tgroup-name"><strong>${esc(g.clientName)}</strong><span class="${overdue ? 'due-warn' : ''}">${sub}</span></a><button type="button" class="btn ghost small" data-add-for="${cid}">+ Task</button></div>`
          : `<div class="tgroup-head"><div class="tgroup-name"><strong>General</strong><span>${sub}</span></div></div>`;
        return `<section class="tgroup">${header}<ul class="list">${g.items.map(t => renderTaskRow(t, false)).join('')}</ul></section>`;
      }).join('');
    }
  } else {
    const manualDoneCount = doneTasks.filter(t => t.kind === 'manual').length;
    listHtml = doneTasks.length
      ? `${manualDoneCount ? '<div class="actions" style="margin:0 0 .8rem"><button type="button" class="btn ghost small" id="clearDone">Clear completed manual tasks</button></div>' : ''}<ul class="list">${doneTasks.map(t => renderTaskRow(t, true)).join('')}</ul>`
      : '<p class="empty">No completed tasks yet.</p>';
  }

  const followRows = follow.map(c => {
    const sub = lastNote[c.id] ? `Last note ${agoText(lastNote[c.id])}` : 'No notes yet';
    return `<li class="row"><a class="crow grow" href="#/client/${c.id}" style="border:0;padding:0;box-shadow:none;background:none"><span class="avatar" aria-hidden="true">${esc(initials(c.name))}</span><span class="cmeta"><strong>${esc(c.name)}</strong><span>${sub}</span></span></a><a class="btn ghost small" href="#/note/${c.id}/new">+ Note</a></li>`;
  }).join('');

  const summaryBits = [];
  if (openAll.length) summaryBits.push(`${openAll.length} to do`);
  if (follow.length) summaryBits.push(`${follow.length} overdue for contact`);
  const clientFilterHtml = clientIdsInTasks.length > 1
    ? `<select id="taskClient" class="tselect" aria-label="Filter by client">
        <option value="all"${taskClientFilter === 'all' ? ' selected' : ''}>All clients</option>
        ${clientIdsInTasks.sort((a, b) => (a === '0' ? 1 : b === '0' ? -1 : (byId[a]?.name || '').localeCompare(byId[b]?.name || ''))).map(id => `<option value="${id}"${taskClientFilter === id ? ' selected' : ''}>${esc(id === '0' ? 'General' : (byId[id]?.name || 'Client'))}</option>`).join('')}
      </select>`
    : '';

  app.innerHTML = `<header class="hero"><h1>Tasks</h1><p>${summaryBits.length ? summaryBits.join(' · ') : 'All caught up'}</p></header>
    <div class="task-bar">
      <button type="button" class="btn" id="newTask">+ Add task</button>
      <div class="seg" role="tablist" aria-label="Task status">
        <button type="button" role="tab" aria-selected="${taskFilter === 'todo'}" data-tfilter="todo">To do (${openAll.length})</button>
        <button type="button" role="tab" aria-selected="${taskFilter === 'done'}" data-tfilter="done">Done (${doneAll.length})</button>
      </div>
    </div>
    ${clientFilterHtml ? `<div style="margin-bottom:.9rem">${clientFilterHtml}</div>` : ''}
    ${listHtml}
    ${taskFilter === 'todo' && taskClientFilter === 'all' && follow.length ? `<section class="section"><h2>Clients due for contact <span class="pill warn">${follow.length}</span></h2>
      <p class="hint">No note in the last ${FOLLOW_UP_DAYS} days.</p>
      <ul class="list">${followRows}</ul></section>` : ''}`;

  $('#newTask').onclick = async () => { if (await taskDialog(clients, taskClientFilter !== 'all' ? +taskClientFilter : 0)) tasksView(); };
  $$('[data-add-for]').forEach(b => b.onclick = async () => { if (await taskDialog(clients, +b.dataset.addFor)) tasksView(); });
  $$('[data-tfilter]').forEach(b => b.onclick = () => { taskFilter = b.dataset.tfilter; tasksView(); });
  const cf = $('#taskClient'); if (cf) cf.onchange = () => { taskClientFilter = cf.value; tasksView(); };
  const cd = $('#clearDone');
  if (cd) cd.onclick = () => {
    saveManualTasks(getManualTasks().filter(t => !t.doneAt || (taskClientFilter !== 'all' && String(t.clientId || 0) !== taskClientFilter)));
    tasksView();
  };
  $$('.task-check').forEach(b => b.onclick = async () => {
    if (navigator.vibrate) navigator.vibrate(8);
    if (b.dataset.kind === 'plan') {
      const note = await DB.get('notes', +b.dataset.note);
      if (!note) return;
      const key = b.dataset.key;
      const nextDone = { ...(note.planDone || {}) };
      if (nextDone[key]) delete nextDone[key];
      else nextDone[key] = Date.now();
      note.planDone = prunePlanDone(note.plan, nextDone);
      await DB.put('notes', note);
    } else {
      const list = getManualTasks();
      const t = list.find(x => x.id === b.dataset.task);
      if (!t) return;
      t.doneAt = t.doneAt ? 0 : Date.now();
      saveManualTasks(list);
    }
    tasksView();
  });
  $$('[data-del-task]').forEach(b => b.onclick = () => {
    saveManualTasks(getManualTasks().filter(t => t.id !== b.dataset.delTask));
    tasksView();
  });
}

/* ================= Router ================= */
const routes = [
  [/^#\/?$/, () => clientsView()],
  [/^#\/client\/new$/, () => clientForm(null)],
  [/^#\/client\/(\d+)$/, m => clientView(+m[1])],
  [/^#\/client\/(\d+)\/edit$/, m => clientForm(+m[1])],
  [/^#\/note\/(\d+)\/(new|\d+)$/, m => noteForm(+m[1], m[2] === 'new' ? null : +m[2])],
  [/^#\/reminders$/, () => remindersView()],
  [/^#\/(?:today|aroha|tasks)$/, () => tasksView()],
  [/^#\/settings$/, () => settingsView()],
];
async function route() {
  if (locked) return;
  if (leaveNote) { const f = leaveNote; leaveNote = null; await f(); }
  applyDailyColor();
  stopDictation();
  const h = location.hash || '#/';
  for (const [re, fn] of routes) { const m = h.match(re); if (m) { await fn(m); break; } }
  const tab = h.startsWith('#/reminders') ? 'reminders' : h.startsWith('#/settings') ? 'settings' : (h.startsWith('#/today') || h.startsWith('#/aroha') || h.startsWith('#/tasks')) ? 'tasks' : 'clients';
  $$('#tabs a').forEach(a => a.classList.toggle('active', a.dataset.tab === tab));
  app.classList.remove('enter'); void app.offsetWidth; app.classList.add('enter');
  window.scrollTo(0, 0);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  applyDailyColor();
  if (hasPin() && !locked && Date.now() - hiddenAt > 60000) lock();
  else if (!locked) { unlockTodayTheme(); checkReminders(); }
});
window.addEventListener('hashchange', route);

(async function init() {
  try { await dbReady; } catch { app.innerHTML = '<p class="empty">Case Flow can’t store data in this browser. Turn off private browsing and try again.</p>'; return; }
  await applyDailyColor();
  await sweepDuplicateNotes().catch(() => {});
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
  await initCloud().catch(() => {});
  if (hasPin()) lock(); else { unlockTodayTheme(); route(); checkReminders(); }
  setInterval(checkReminders, 15000);
  setInterval(() => {
    applyDailyColor();
    if (!locked && ['#/today', '#/aroha', '#/tasks'].includes(location.hash) && !$('dialog[open]')) tasksView();
  }, 60000);
})();