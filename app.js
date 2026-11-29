'use strict';

/* ================= Basics ================= */
const MAX_CLIENTS = 20;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const app = $('#app');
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
/** Adds dictated text. In bullet boxes, saying "next point" starts a new line. */
function addSpoken(ta, text) {
  const t = (text || '').trim(); if (!t) return;
  const notify = () => ta.dispatchEvent(new Event('input', { bubbles: true }));
  const polish = localStorage.getItem('cf_polish') !== '0';
  if (ta.tagName !== 'TEXTAREA') {
    ta.value = ta.value.trim() ? appendText(ta.value, t) : (polish ? professionalise(t) : t.charAt(0).toUpperCase() + t.slice(1));
    notify(); return;
  }
  // every pause in your speech becomes its own bullet
  for (const part of t.split(BULLET_RE)) {
    for (const sent of part.replace(/([.!?])\s+/g, '$1\u0001').split('\u0001')) {
      for (let p of breakLong(sent.trim())) {
        p = p.replace(/\b(?:um+|uh+|erm)\b[,]?\s*/gi, '').replace(/^[,;:\s]+|[.!?,;:\s]+$/g, '').trim();
        if (p.length < 2) continue;
        p = polish ? professionalise(p) : p.charAt(0).toUpperCase() + p.slice(1);
        ta.value = ta.value.trim() ? ta.value.replace(/\s+$/, '') + '\n' + p : p;
      }
    }
  }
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
  const rq = indexedDB.open('caseflow', 1);
  rq.onupgradeneeded = () => {
    const db = rq.result;
    db.createObjectStore('clients', { keyPath: 'id', autoIncrement: true });
    db.createObjectStore('notes', { keyPath: 'id', autoIncrement: true }).createIndex('clientId', 'clientId');
    db.createObjectStore('reminders', { keyPath: 'id', autoIncrement: true });
  };
  rq.onsuccess = () => { H = rq.result; res(); };
  rq.onerror = () => rej(rq.error);
});
const st = (n, m = 'readonly') => H.transaction(n, m).objectStore(n);
const wrap = rq => new Promise((res, rej) => { rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); });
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
    if (!item?.syncId) continue;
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
        records[table] = mergeRecords(remote.records?.[table], local[table]).filter(rec => Number(deleted[`${table}:${rec.syncId}`] || 0) < Number(rec._syncUpdatedAt || 0));
      }

      const oldBySyncId = {};
      for (const table of CLOUD_TABLES) oldBySyncId[table] = new Map(local[table].filter(x => x.syncId).map(x => [x.syncId, x]));
      for (const table of CLOUD_TABLES) await DB.clear(table);
      const clientIdBySyncId = new Map();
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
      const payload = { version: 1, records, deleted, syncedAt: new Date().toISOString() };
      const { error: writeError } = await cloud.from('caseflow_cloud').upsert({ user_id: cloudUser.id, payload, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
      if (writeError) throw writeError;
      localStorage.setItem('cf_cloud_deleted', JSON.stringify(deleted));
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
let SILENCE_MS = 60000;   // stop after this long with no speech at all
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
    clearTimeout(l.startTimer);
    if (!l.started) l.startTimer = setTimeout(() => {
      if (live === l && !l.started) { stopDictation(); toast('The microphone didn’t start. Check the site’s microphone permission and that you’re online, or use the microphone on your keyboard.'); }
    }, 6000);
    rec.onstart = () => { l.started = true; clearTimeout(l.startTimer); setStatus('Listening… tap the red mic to stop'); };
    rec.onresult = e => {
      gotAny = true; l.lastActivity = Date.now(); l.quickFails = 0;
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) {
          if (i < next) continue;                       // already added (some phones repeat results)
          next = i + 1;
          let piece = t.trim();
          if (committed && piece.startsWith(committed)) piece = piece.slice(committed.length).trim();   // phone sent the whole sentence again
          if (piece) { addSpoken(ta, piece); committed = t.trim(); }
          setStatus('Listening… tap the red mic to stop');
        } else interim += t;
      }
      if (interim) setStatus('Hearing: ' + interim.trim());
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
      // The phone ended the session on its own (it does this after a pause). Start straight away again.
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

/* ================= Professional wording (rule-based, on this phone) ================= */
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
  // first person becomes SW
  [/\bI saw (?=(?:the |a |their |her |his )?(?:child|children|tamariki|baby|pepi|pēpi|infant|toddler|boy|girl)\b)/g, 'SW sighted '],
  [/\bI (?:could see|saw|observed|noticed) /g, 'SW observed '],
  [/\bI (?:talked|chatted) (?:about|with|to) /g, 'SW spoke with '],
  [/\bI (?:think|feel) (?:that )?/g, 'SW’s impression is that '],
  [/\bI felt (?:that )?/g, 'SW formed the impression that '],
  [/\bI am\b/g, 'SW is'], [/\bI have\b/g, 'SW has'], [/\bI would\b/g, 'SW would'], [/\bI will\b/g, 'SW will'],
  [/\bI\b/g, 'SW'], [/\b(with|to|told|asked|for|gave|showed) me\b/g, '$1 SW'], [/\bmy\b/g, 'SW’s'],
  // reported speech and observations
  [/\btold SW (?:that )?/g, 'advised SW that '],
  [/\b(?:said|says|mentioned|stated) that\b/gi, 'reported that'],
  [/\b(?:said|says|mentioned|stated)\s+(?!to\b|that\b|yes\b|no\b|hello\b|hi\b|thanks\b|thank\b)/gi, 'reported that '],
  [/\b(?:looked|looks|seemed|seems)\s+(?=(?:well|happy|healthy|content|settled|tired|upset|calm|unwell|clean|comfortable|sad|anxious|relaxed|distressed|engaged|good|fine|ok|okay)\b)/gi, 'appeared '],
  [/\blooked like\b/gi, 'appeared to be'], [/\btalked about\b/gi, 'discussed'], [/\ba bit\b/gi, 'somewhat'],
  // names, acronyms, te reo
  [/\bwhanau ora\b/gi, 'Whānau Ora'], [/\bwhanau\b/gi, 'whānau'], [/\bmaori\b/gi, 'Māori'], [/\bpepi\b/gi, 'pēpi'], [/\bkorero\b/gi, 'kōrero'],
  [/\bkainga ora\b/gi, 'Kāinga Ora'], [/\boranga tamariki\b/gi, 'Oranga Tamariki'], [/\bfamily start\b/gi, 'Family Start'], [/\bplunket\b/gi, 'Plunket'],
  [/\bwinz\b/gi, 'WINZ'], [/\bmsd\b/gi, 'MSD'], [/\bece\b/gi, 'ECE'], [/\bgp\b/gi, 'GP'], [/\bfv\b/gi, 'FV'], [/\bcfp\b/gi, 'CFP'], [/\bacc\b/g, 'ACC'],
  [/\bSW SW\b/g, 'SW'], [/\s{2,}/g, ' '], [/\s+([,.;])/g, '$1'],
];
function professionalise(text) {
  let t = String(text);
  for (const [re, rep] of POLISH_RULES) t = t.replace(re, rep);
  t = t.trim().replace(/^[,;\s]+/, '');
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/* ================= PIN lock (screen lock, not encryption) ================= */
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
  if (changed && !locked && location.hash === '#/reminders') route();
}
function icsText(r) {
  const z = ms => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const e = s => String(s).replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Case Flow//EN', 'BEGIN:VEVENT', `UID:caseflow-${r.id}-${r.time}@caseflow.local`,
    `DTSTAMP:${z(Date.now())}`, `DTSTART:${z(r.time)}`, `DTEND:${z(r.time + 900000)}`, `SUMMARY:${e(r.title)}`];
  if (r.repeatDaily) L.push('RRULE:FREQ=DAILY');
  L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${e(r.title)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR');
  return L.join('\r\n');
}
function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(text instanceof Blob ? text : new Blob([text], { type })); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function reminderDialog(clientId, defaultTitle) {
  return new Promise(res => {
    const d = openDialog(`<form method="dialog"><h2>New reminder</h2>
      <label for="rt">What to remember</label><input id="rt" type="text" value="${esc(defaultTitle)}" required>
      <label for="rd" style="margin-top:.7rem">When</label><input id="rd" type="datetime-local" value="${toLocalInput(Date.now() + 3600000)}" required>
      <label class="check" style="margin-top:.8rem"><input id="rr" type="checkbox"> Repeat daily</label><p class="err" id="rerr"></p>
      <div class="row"><button class="btn ghost" value="cancel">Cancel</button><button class="btn" value="ok">Save reminder</button></div></form>`);
    $('form', d).addEventListener('submit', async e => {
      if (e.submitter && e.submitter.value === 'cancel') return;
      const time = new Date($('#rd').value).getTime(), repeat = $('#rr').checked;
      if (!$('#rt').value.trim() || isNaN(time)) { e.preventDefault(); $('#rerr').textContent = 'Add a title and a time.'; return; }
      if (!repeat && time <= Date.now()) { e.preventDefault(); $('#rerr').textContent = 'Pick a time in the future.'; return; }
      d.dataset.rec = JSON.stringify({ title: $('#rt').value.trim(), time, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC', clientId, repeatDaily: repeat, done: false });
    });
    d.onclose = async () => {
      if (d.returnValue !== 'ok' || !d.dataset.rec) return res(false);
      await DB.put('reminders', JSON.parse(d.dataset.rec)); res(true);
    };
  });
}

/* ================= Word document (matches your case note template) ================= */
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
  app.innerHTML = `<header class="hero"><h1>Case Flow</h1><div class="meter" role="img" aria-label="${clients.length} of ${MAX_CLIENTS} clients">${ticks}</div>
      <p>${clients.length} of ${MAX_CLIENTS} clients${drafts ? ` · ${drafts} draft note${drafts === 1 ? '' : 's'} to finish` : ''}</p></header>
    ${clients.length ? `<ul class="list">${clients.map(c => { const st = stats[c.id] || { count: 0, drafts: 0 }; const sub = [c.culturalName, c.pronouns].filter(Boolean).join(' · ');
      return `<li><a class="crow" href="#/client/${c.id}"><span class="avatar" aria-hidden="true">${esc(initials(c.name))}</span><span class="cmeta"><strong>${esc(c.name)}</strong><span>${esc(sub || (st.count + (st.count === 1 ? ' note' : ' notes')))}</span></span>${st.drafts ? `<span class="pill warn">${st.drafts} draft${st.drafts === 1 ? '' : 's'}</span>` : ''}<span class="chev" aria-hidden="true">›</span></a></li>`; }).join('')}</ul>`
      : '<p class="empty">No clients yet. Add your first client to start taking notes.</p>'}
    <a class="fab" href="#/client/new">+ New client</a>`;
  $('.fab').onclick = e => { if (clients.length >= MAX_CLIENTS) { e.preventDefault(); toast('You’ve reached the 20 client limit.'); } };
}

async function clientForm(id) {
  const c = id ? await DB.get('clients', id) : null;
  if (id && !c) { location.hash = '#/'; return; }
  const n = await DB.all('clients');
  if (!id && n.length >= MAX_CLIENTS) { toast('You’ve reached the 20 client limit.'); location.hash = '#/'; return; }
  app.innerHTML = `${head(id ? 'Edit client' : 'New client', id ? `#/client/${id}` : '#/', id ? '<button class="btn small ghost danger-text" id="del" type="button">Delete</button>' : '')}
    <form id="cf" class="stack">
      <div><label for="name">Name</label><input id="name" type="text" required autocomplete="off" value="${esc(c?.name)}"></div>
      <div><label for="cn">Cultural name or iwi (optional)</label><input id="cn" type="text" autocomplete="off" value="${esc(c?.culturalName)}"></div>
      <div><label for="pr">Pronouns (optional)</label><input id="pr" type="text" autocomplete="off" value="${esc(c?.pronouns)}"></div>
      <div><label for="up">Usually present (fills each new note)</label><input id="up" type="text" autocomplete="off" placeholder="SW, Mum, Nana" value="${esc((c?.usualPresent ?? ['SW']).join(', '))}"></div>
      <div><label for="nt">Background notes</label><textarea id="nt" rows="4" style="padding-right:.8rem">${esc(c?.notes)}</textarea></div>
      <button class="btn" type="submit">Save client</button></form>`;
  $('#cf').onsubmit = async e => {
    e.preventDefault();
    const rec = { ...(c || {}), name: $('#name').value.trim(), culturalName: $('#cn').value.trim(), pronouns: $('#pr').value.trim(), notes: $('#nt').value.trim(), usualPresent: splitNames($('#up').value) };
    const newId = await DB.put('clients', rec);
    location.hash = `#/client/${c ? id : newId}`;
  };
  if (id) $('#del').onclick = async () => {
    if (!await confirmBox('Delete this client, all their case notes and their reminders? This can’t be undone.')) return;
    for (const x of await DB.notesFor(id)) await DB.del('notes', x.id);
    for (const r of await DB.all('reminders')) if (r.clientId === id) await DB.del('reminders', r.id);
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
  services: 'Which services or agencies are involved?', plan: 'What happens next?',
};
const STEP_LABEL = Object.fromEntries([...HEAD_FIELDS.map(([k, l]) => [k, l]), ...SECTIONS]);

async function noteForm(clientId, noteId) {
  const c = await DB.get('clients', clientId);
  if (!c) { location.hash = '#/'; return; }
  const n = noteId ? await DB.get('notes', noteId) : null;
  const legacy = ['presentingNeed', 'korero', 'strengths', 'actions', 'culturalConsiderations', 'followUp'];
  const today = toDateInput(Date.now());
  const vals = { visitDate: n?.visitDate || (n ? toDateInput(n.dateTime) : today) };
  for (const k of FIELD_KEYS) vals[k] = n ? ((k === 'general' && !('general' in n)) ? legacy.map(x => n[x]).filter(Boolean).join('\n') : (n[k] ?? '')) : '';
  if (!n) vals.present = (c.usualPresent ?? ['SW']).join(', ');           // autofill Present
  let currentId = n?.id, dirty = false, deleted = false, userEdited = false, timer = null, chain = Promise.resolve();
  let mode = n ? 'review' : 'guide', step = 0, saveText = 'Autosave on'; const extraNames = [];
  const total = FIELD_KEYS.length;

  /* ---- autosave (reads the values, never the screen) ---- */
  const setState = t => { saveText = t; const el = $('#saveState'); if (el) el.textContent = t; };
  const build = () => {
    const rec = { ...(n || {}), clientId }; delete rec.draftTranscript;
    rec.visitDate = vals.visitDate || today; rec.dateTime = new Date(rec.visitDate + 'T12:00:00').getTime();
    for (const k of FIELD_KEYS) rec[k] = (vals[k] || '').trim();
    return rec;
  };
  const learnPresent = async str => {
    const fresh = await DB.get('clients', clientId); if (!fresh) return;
    const usual = fresh.usualPresent ?? ['SW'], known = fresh.knownPresent || [], has = (list, x) => list.some(u => u.toLowerCase() === x.toLowerCase());
    const add = splitNames(str).filter(x => !has(usual, x) && !has(known, x));
    if (add.length) await DB.put('clients', { ...fresh, knownPresent: [...known, ...add] });
  };
  const save = (final = false) => {
    if (deleted) return Promise.resolve(null);
    if (final) stopDictation();
    if (!final && !currentId && !userEdited) return Promise.resolve(null);
    const rec = build();
    if (!final && !currentId && !FIELD_KEYS.some(k => rec[k])) return Promise.resolve(null);
    const p = chain.then(async () => {
      if (deleted) return null;
      if (currentId) rec.id = currentId;
      currentId = await DB.put('notes', rec); rec.id = currentId; dirty = false;
      setState('Saved ' + new Date().toLocaleTimeString('en-NZ', { hour: 'numeric', minute: '2-digit' }));
      const del = $('#delnote'); if (del) del.hidden = false;
      if (final) await learnPresent(rec.present);
      return rec;
    }).catch(() => { setState('Couldn’t autosave. Tap Save note.'); return null; });
    chain = p; return p;
  };
  const queueSave = () => { dirty = true; setState('Saving…'); clearTimeout(timer); timer = setTimeout(() => save(false), 700); };
  const change = (k, v) => { vals[k] = v; userEdited = true; queueSave(); };
  const flush = () => { clearTimeout(timer); return dirty && !deleted ? save(false) : chain; };
  const onHide = () => { if (document.hidden) flush(); };
  document.addEventListener('visibilitychange', onHide); window.addEventListener('pagehide', flush);
  leaveNote = () => { document.removeEventListener('visibilitychange', onHide); window.removeEventListener('pagehide', flush); return flush(); };

  const orbHtml = '<button type="button" class="orb" id="orb" data-for="g-in" aria-label="Start talking"><span class="ring"></span><span class="ring r2"></span>' + ICON_MIC + '</button><div class="wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>';
  const wire = () => $$('.mic, .orb').forEach(b => b.onclick = () => { if (navigator.vibrate) navigator.vibrate(8); toggleDictation(b, $('#' + b.dataset.for)); });

  /* ---- guided walk-through: one heading at a time ---- */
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
      body = `${orbHtml}<input id="g-in" type="text" autocomplete="off" placeholder="e.g. first home visit" value="${esc(vals[key])}">`;
    } else {
      body = `${orbHtml}<textarea id="g-in" rows="6" placeholder="Your words appear here, one bullet per line. You can edit them.">${esc(vals[key])}</textarea>
        <label class="switchrow compact"><input type="checkbox" id="polish"${localStorage.getItem('cf_polish') === '0' ? '' : ' checked'}><span>Professional wording</span></label>`;
    }
    app.innerHTML = `${head('New note', `#/client/${clientId}`)}
      <p class="sub">${esc(c.name)} · <span id="saveState">${esc(saveText)}</span></p>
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
    if (gi) gi.addEventListener('input', () => { change(key, gi.value); syncNext(); });
    const pol = $('#polish'); if (pol) pol.onchange = e => localStorage.setItem('cf_polish', e.target.checked ? '1' : '0');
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

  /* ---- review: everything on one screen, editable ---- */
  function drawReview() {
    stopDictation();
    const sect = (k, l, inner, extra = '') => `<div class="sect s-${k}" id="w-${k}"><div class="shead"><label for="f-${k}">${l}</label>${extra}<span class="tick" aria-hidden="true">${ICON_CHECK}</span></div>${inner}${micBtn('f-' + k, 'Dictate ' + l)}</div>`;
    app.innerHTML = `${head('Review note', `#/client/${clientId}`, `<button class="btn small ghost danger-text" id="delnote" type="button"${currentId ? '' : ' hidden'}>Delete</button>`)}
      <p class="sub">${esc(c.name)} · <span id="saveState">${esc(saveText)}</span></p>
      <form id="nf" class="stack">
        <div class="progress" id="prog" role="status"><div class="ptext"><strong id="pcount"></strong><span id="plabel"></span></div><div class="pbar"><i id="pfill"></i></div>
          <div class="chips">${FIELD_KEYS.map(k => `<button type="button" class="chip" data-k="${k}">${ICON_CHECK}${CHIP_LABELS[k]}</button>`).join('')}</div></div>
        ${!n ? '<button type="button" class="btn ghost" id="tosteps">Back to steps</button>' : ''}
        <div class="sect"><div class="shead"><label for="f-visitDate">Date</label></div><input id="f-visitDate" type="date" required value="${esc(vals.visitDate)}"></div>
        ${HEAD_FIELDS.map(([k, l, ph]) => sect(k, l, `<input id="f-${k}" type="text" autocomplete="off" placeholder="${ph}" value="${esc(vals[k])}">`, k === 'childSighted' ? '<div class="seg" id="yn" role="radiogroup" aria-label="Child sighted"><button type="button" role="radio" data-v="Yes">Yes</button><button type="button" role="radio" data-v="No">No</button></div>' : '')).join('')}
        ${SECTIONS.map(([k, l]) => sect(k, l, `<textarea id="f-${k}" rows="4" placeholder="One point per line. Each line becomes a bullet.">${esc(vals[k])}</textarea>`)).join('')}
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
    const ts = $('#tosteps'); if (ts) ts.onclick = () => { mode = 'guide'; step = 0; draw(); };
    $('#nf').onsubmit = async e => { e.preventDefault(); await save(true); location.hash = `#/client/${clientId}`; };
    $('#wordbtn').onclick = async () => {
      const rec = await save(true); if (!rec) return;
      download(docxName(rec, c), buildDocx(rec), DOCX_MIME); toast('Saved as Word in your Downloads.');
    };
    $('#sendbtn').onclick = async () => { const rec = await save(true); if (rec) await sendWord(rec, c); };
    $('#delnote').onclick = async () => {
      if (!await confirmBox('Delete this note? This can’t be undone.')) return;
      deleted = true; clearTimeout(timer);
      await chain; if (currentId) await DB.del('notes', currentId);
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
  const cloudSection = !cloudConfigured()
    ? '<section class="section card"><h2 style="margin-top:0">Email login and cloud sync</h2><p class="hint">Supabase setup is needed before you can sign in. Follow SUPABASE-SETUP.md, then add the project URL and public key to supabase-config.js.</p></section>'
    : cloudUser
      ? `<section class="section card"><h2 style="margin-top:0">Email login and cloud sync</h2><p class="hint">Signed in as ${esc(cloudUser.email || 'your account')}. Notes and reminders sync to this account.</p><div class="actions"><button class="btn" id="syncnow" type="button">Sync now</button>${window.CASEFLOW_SUPABASE?.vapidPublicKey ? '<button class="btn ghost" id="pushon" type="button">Enable push reminders</button>' : '<span class="hint">Add the VAPID public key in supabase-config.js after setup to enable push.</span>'}<button class="btn ghost" id="signout" type="button">Sign out</button></div><p class="hint" id="cloudstatus" role="status"></p></section>`
      : '<section class="section card"><h2 style="margin-top:0">Email login and cloud sync</h2><p class="hint">Sign in on each device to sync notes and reminders. Your existing device data will be merged into this account on first sync.</p><label for="cloudemail">Email</label><input id="cloudemail" type="email" autocomplete="email"><label for="cloudpass" style="margin-top:.6rem">Password</label><input id="cloudpass" type="password" autocomplete="current-password"><div class="actions"><button class="btn" id="cloudlogin" type="button">Sign in</button><button class="btn ghost" id="cloudsignup" type="button">Create account</button></div><p class="hint" id="cloudstatus" role="status"></p></section>';
  app.innerHTML = `<header class="hero"><h1>Settings</h1></header>
    <section class="section card"><h2 style="margin-top:0">Appearance</h2>
      <p class="hint">Choose the look that feels comfortable. Your choice is saved on this device; the accent color follows AROHA’s centre for the current weekday.</p>
      <label class="switchrow compact theme-switch"><input id="themeToggle" type="checkbox" role="switch" aria-label="Use light appearance" ${isLight ? 'checked' : ''}><span>Light appearance <small id="themeName">${isLight ? 'On' : 'Off · dark appearance active'}</small></span></label></section>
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
      <button class="btn ghost" id="import" type="button">Restore from backup</button><input id="file" type="file" accept="application/json,.json" hidden></section>
    <section class="section card"><h2 style="margin-top:0">Your beats</h2>
      <p class="hint">Play your own productions in the background while you take notes or reflect.</p>
      <label class="switchrow compact"><input id="beats-toggle" type="checkbox" role="switch" aria-label="Enable beats" ${beats.enabled ? 'checked' : ''}><span>Enable your beats</span></label>
      <select id="beats-select" style="margin-top:.6rem;padding:.4rem;border-radius:6px">${beats.list.map(b => `<option value="${b.id}" ${beats.current === b.id ? 'selected' : ''}>${b.name}</option>`).join('')}</select>
      <input type="range" id="beats-volume" min="0" max="1" step="0.1" value="${localStorage.getItem('cf_beats_volume') || '0.5'}" style="margin-top:.6rem;width:100%"></section>`;
    <section class="section card"><h2 style="margin-top:0">Healing sounds</h2>
      <p class="hint">Soft ambient sounds for reflection and note-taking. Works best with headphones.</p>
      <label for="healing-toggle" style="margin-top:.6rem"><input id="healing-toggle" type="checkbox" role="switch" aria-label="Healing sounds" ${healingSounds.enabled ? 'checked' : ''}><span>Enable healing sounds</span></label>
      <select id="healing-select" style="margin-top:.6rem;padding:.4rem;border-radius:6px">
        <option value="none" ${healingSounds.current === 'none' ? 'selected' : ''}>None</option>
        <option value="rain" ${healingSounds.current === 'rain' ? 'selected' : ''}>Rain</option>
        <option value="ocean" ${healingSounds.current === 'ocean' ? 'selected' : ''}>Ocean waves</option>
        <option value="forest" ${healingSounds.current === 'forest' ? 'selected' : ''}>Forest</option>
        <option value="singingBowl" ${healingSounds.current === 'singingBowl' ? 'selected' : ''}>Tibetan singing bowl</option>
        <option value="drone" ${healingSounds.current === 'drone' ? 'selected' : ''}>Deep drone</option>
      </select>
      <input type="range" id="healing-volume" min="0" max="1" step="0.1" value="${localStorage.getItem('cf_healing_volume') || '0.5'}" style="margin-top:.6rem;width:100%">
    </section>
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
    const data = { app: 'case-flow', version: 1, exportedAt: new Date().toISOString(), clients: await DB.all('clients'), notes: await DB.all('notes'), reminders: await DB.all('reminders'), reflection: { practice: practiceState(), quote: localStorage.getItem('cf_aroha_quote') } };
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
      if (d.reflection?.practice) localStorage.setItem('cf_aroha_practice', JSON.stringify(d.reflection.practice)); else localStorage.removeItem('cf_aroha_practice');
      if (d.reflection?.quote) localStorage.setItem('cf_aroha_quote', d.reflection.quote); else localStorage.removeItem('cf_aroha_quote');
      toast('Backup restored.'); location.hash = '#/';
    } catch { toast('That file isn’t a Case Flow backup.'); }
  };
  $('#beats-toggle').onchange = e => { beats.enabled = e.target.checked; localStorage.setItem('cf_beats', e.target.checked ? '1' : '0'); if (e.target.checked && beats.current !== 'none') beats.play(beats.current); else beats.stop(); };
  $('#beats-select').onchange = e => { beats.set(e.target.value); };
  $('#beats-volume').oninput = e => { beats.setVolume(Number(e.target.value)); };
}
  $('#healing-toggle').onchange = e => { healingSounds.enabled = e.target.checked; localStorage.setItem('cf_healing_sounds', e.target.checked ? '1' : '0'); if (e.target.checked && healingSounds.current !== 'none') healingSounds.play(healingSounds.current); else healingSounds.stop(); };
  $('#healing-select').onchange = e => { healingSounds.set(e.target.value); };
  $('#healing-volume').oninput = e => { healingSounds.setVolume(Number(e.target.value)); };

/* ================= AROHA-inspired daily reflection ================= */
const AROHA_WHakatauki = [
  { mi: 'He tangata! He tangata! He tangata!', en: 'It is people, it is people, it is people.', note: 'A reminder that people are at the heart of wellbeing.' },
  { mi: 'Whaowhia te kete mātauranga.', en: 'Fill the basket of knowledge.', note: 'Keep learning and gathering knowledge.' },
  { mi: 'Mā te wā.', en: 'Time will tell.', note: 'Some things become clear in their own time.' },
  { mi: 'Kia kaha, kia māia, kia manawanui.', en: 'Be strong, be brave, be steadfast.', note: 'A call to meet difficulty with courage and persistence.' },
  { mi: 'Ehara taku toa i te toa takitahi, engari he toa takitini.', en: 'My strength is not mine alone; it comes from many.', note: 'Recognise the people and relationships that support us.' },
  { mi: 'Nāu te rourou, nāku te rourou, ka ora ai te iwi.', en: 'With your food basket and mine, the people will thrive.', note: 'Shared contributions help a community flourish.' },
  { mi: 'Aroha mai, aroha atu.', en: 'Love received, love returned.', note: 'Care and kindness are reciprocal.' },
];
const AROHA_CENTRES = [
  { key: 'sacral', day: 'Monday', name: 'Creativity', color: '#c9803d', gif: 'golden_meditation_loop.gif', focus: 'Feeling, connection, and making space for creative energy.' },
  { key: 'solar', day: 'Tuesday', name: 'Agency', color: '#d3ab3f', gif: 'golden_hex_loop.gif', focus: 'Confidence, choice, and taking purposeful action.' },
  { key: 'throat', day: 'Wednesday', name: 'Expression', color: '#3f7ea8', gif: 'blue_loop.gif', focus: 'Listening, speaking clearly, and sharing what matters.' },
  { key: 'eye', day: 'Thursday', name: 'Third eye · Perspective', color: '#5a5aa0', gif: 'violet_loop.gif', focus: 'Reflection, insight, and seeing the wider picture.' },
  { key: 'heart', day: 'Friday', name: 'Connection', color: '#4f8f6b', gif: 'green_heart_loop.gif', focus: 'Care, compassion, and relationships.' },
  { key: 'root', day: 'Saturday', name: 'Foundation', color: '#b8443a', gif: 'meditation_loop.gif', focus: 'Grounding, safety, and the things that help us feel steady.' },
  { key: 'crown', day: 'Sunday', name: 'Crown', color: '#8a5aa8', gif: 'lavender_loop.gif', focus: 'Purpose, belonging, and connection to something larger.' },
];
const AROHA_ASCENDING = ['root', 'sacral', 'solar', 'heart', 'throat', 'eye', 'crown'];
function applyDailyColor() {
  const dayName = new Intl.DateTimeFormat('en-NZ', { weekday: 'long' }).format(new Date());
  const centre = AROHA_CENTRES.find(c => c.day === dayName);
  if (!centre) return false;
  const root = document.documentElement, changed = root.dataset.dayColor !== centre.key;
  root.dataset.dayColor = centre.key;
  root.style.setProperty('--day-color', centre.color);
  root.style.setProperty('--day-gif', `url("https://qwintzbeatz.github.io/AROHA/${centre.gif}")`);
  return changed;
}
applyDailyColor();
let arohaSessionTimer = null;
function localDayKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
function arohaTodayIndex() {
  const key = 'cf_aroha_quote', today = localDayKey();
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null');
    if (saved?.date === today && Number.isInteger(saved.index)) return saved.index % AROHA_WHakatauki.length;
  } catch { /* use date-based default */ }
  const day = Math.floor(new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime() / 86400000);
  return ((day % AROHA_WHakatauki.length) + AROHA_WHakatauki.length) % AROHA_WHakatauki.length;
}
function saveArohaQuote(index) { localStorage.setItem('cf_aroha_quote', JSON.stringify({ date: localDayKey(), index })); }
function moonPhase(date = new Date()) {
  const cycle = 29.530588853;
  const age = ((date.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 86400000 % cycle + cycle) % cycle;
  const names = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
  const index = Math.round(age / cycle * 8) % 8;
  return { name: names[index], age: Math.round(age), illumination: Math.round((1 - Math.cos(2 * Math.PI * age / cycle)) / 2 * 100) };
}
function practiceState() {
  try { return JSON.parse(localStorage.getItem('cf_aroha_practice') || '{}') || {}; } catch { return {}; }
}
function streakCount(log, today = new Date()) {
  let count = 0, cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  while ((log[localDayKey(cursor)] || []).length) { count++; cursor.setDate(cursor.getDate() - 1); }
  return count;
}
/* ================= Beats player (your productions) ================= */
const beats = {
  enabled: localStorage.getItem('cf_beats') === '1',
  current: localStorage.getItem('cf_beats_current') || 'none',
  audio: null,
  list: [
    { id: 'none', name: 'No beat', file: null },
    { id: 'beat-1', name: 'Morning Reflection', file: 'beats/beat-1.mp3' },
    { id: 'beat-2', name: 'Lo-fi Session', file: 'beats/beat-2.mp3' },
    { id: 'beat-3', name: 'Deep Focus', file: 'beats/beat-3.mp3' }
  ],
  init() { if (this.enabled && this.current !== 'none') this.play(this.current); },
  play(id) {
    this.stop();
    const b = this.list.find(x => x.id === id);
    if (!b || !b.file) return;
    this.audio = new Audio(b.file);
    this.audio.loop = true;
    this.audio.volume = Number(localStorage.getItem('cf_beats_volume') || 0.5);
    this.audio.play().catch(() => {});
  },
  stop() { if (this.audio) { this.audio.pause(); this.audio.src = ''; this.audio = null; } },
  toggle() {
    this.enabled = !this.enabled; localStorage.setItem('cf_beats', this.enabled ? '1' : '0');
    if (this.enabled && this.current !== 'none') this.play(this.current); else this.stop();
  },
  set(id) {
    this.current = id; localStorage.setItem('cf_beats_current', id);
    if (this.enabled) this.play(id);
  },
  setVolume(v) { if (this.audio) this.audio.volume = v; localStorage.setItem('cf_beats_volume', v); }
};

/* ================= Healing sounds ================= */
const healingSounds = {
  enabled: localStorage.getItem('cf_healing_sounds') === '1',
  current: localStorage.getItem('cf_healing_sound') || 'none',
  audio: null,
  sounds: {
    none: null,
    rain: 'sounds/rain.mp3',
    ocean: 'sounds/ocean.mp3',
    forest: 'sounds/forest.mp3',
    singingBowl: 'sounds/singing-bowl.mp3',
    drone: 'sounds/drone.mp3'
  },
  init() { if (this.enabled && this.current !== 'none') this.play(this.current); },
  play(sound) { this.stop(); const src = this.sounds[sound]; if (!sound || !src) return; this.audio = new Audio(src); this.audio.loop = true; this.audio.volume = 0.5; this.audio.play().catch(() => {}); },
  stop() { if (this.audio) { this.audio.pause(); this.audio.src = ''; this.audio = null; } },
  toggle() { this.enabled = !this.enabled; localStorage.setItem('cf_healing_sounds', this.enabled ? '1' : '0'); if (this.enabled && this.current !== 'none') this.play(this.current); else this.stop(); },
  set(sound) { this.current = sound; localStorage.setItem('cf_healing_sound', sound); if (this.enabled) this.play(sound); },
  setVolume(v) { if (this.audio) this.audio.volume = v; }
};
function arohaView() {
  const today = new Date(), idx = arohaTodayIndex(), quote = AROHA_WHakatauki[idx], moon = moonPhase(today), log = practiceState();
  const todayKey = localDayKey(today), checked = log[todayKey] || [];
  const weekday = (today.getDay() + 6) % 7;
  const todayCentre = AROHA_CENTRES.find(c => c.day === new Intl.DateTimeFormat('en-NZ', { weekday: 'long' }).format(today));
  app.innerHTML = `<header class="hero"><h1>Daily reflection</h1><p>A whakataukī, a moment to pause, and a simple practice for today.</p></header>
    <section class="section card aroha-quote" aria-labelledby="aqtitle"><div class="hint">${esc(fmtD(today.getTime()))} · WHAKATAUKĪ O TE RĀ</div>
      <h2 id="aqtitle" lang="mi">${esc(quote.mi)}</h2><p class="aroha-translation">${esc(quote.en)}</p><p>${esc(quote.note)}</p>
      <div class="row aroha-actions"><button class="btn" id="aqnext" type="button">⟳ New whakataukī</button><button class="btn ghost" id="aqread" type="button">🔊 Read aloud</button></div>
      <small class="hint">Whakataukī and translations can vary by iwi, context, and source. <a href="https://maoridictionary.co.nz/" target="_blank" rel="noreferrer">Te Aka Māori Dictionary</a></small></section>
    <section class="section card"><div class="row"><div class="grow"><h2>Today’s rhythm</h2><p class="hint"><span class="day-swatch" aria-hidden="true"></span>${esc(todayCentre.day)} · ${esc(todayCentre.name)}: ${esc(todayCentre.focus)}</p></div><div class="moonbadge" aria-label="Approximate lunar phase">${'◐'}<b>${esc(moon.name)}</b><small>About ${moon.age} days into cycle · ${moon.illumination}% lit</small></div></div>
      <p class="hint">This is a general astronomical estimate. Maramataka names and practices differ across iwi and rohe; use local knowledge for local observance.</p></section>
    <section class="section card"><h2>Seven day pathway</h2><p class="hint">A contemporary reflection framework presented by AROHA. The centre model is a synthesis, not a universal Māori framework.</p>
      <div class="row aroha-switch" role="group" aria-label="Pathway order"><button class="btn small ghost" data-path="up" type="button">Ascending</button><button class="btn small ghost" data-path="down" type="button">Descending</button><button class="btn small ghost active" data-path="week" type="button">This week</button></div><ol class="aroha-path" id="apath"></ol></section>
    <section class="section card"><div class="row"><div class="grow"><h2>Practice tracker</h2><p class="hint"><b id="astreak">${streakCount(log)}</b> day streak · Tap a centre you reflected on today.</p></div></div><div class="aroha-checkins">${AROHA_CENTRES.map((c, i) => `<button class="pchip ${checked.includes(c.key) ? 'done' : ''}" data-check="${c.key}" aria-pressed="${checked.includes(c.key)}" type="button">${esc(c.day.slice(0, 3))} · ${esc(c.name)}</button>`).join('')}</div></section>
    <section class="section card"><h2>Guided reflection</h2><p class="hint">A short, optional pause through the seven themes. Use the voice guide if it is available in your browser.</p><label class="switchrow compact"><input id="avoice" type="checkbox"><span>Guided voice</span></label><div class="row aroha-actions"><button class="btn" id="astart" type="button">◎ Start guided session</button></div>
      <div id="asession" class="aroha-session" hidden aria-live="polite"><div class="hint" id="aphase">Ready</div><h3 id="aphasename"></h3><p id="aphasedesc"></p><div class="pbar"><i id="aprogress"></i></div><div class="row"><b id="atimer">30 seconds</b><button class="btn small ghost" id="apause" type="button">Pause</button><button class="btn small ghost" id="askip" type="button">Skip phase</button><button class="btn small danger" id="aend" type="button">End session</button></div></div></section>
    <details class="section card aroha-full"><summary>Explore the full AROHA experience</summary><p class="hint">Loads the original interactive learning resource and needs an internet connection.</p><iframe title="Full AROHA interactive learning resource" src="https://qwintzbeatz.github.io/AROHA/" loading="lazy" allow="autoplay" referrerpolicy="strict-origin-when-cross-origin"></iframe></details>
    <p class="hint aroha-source">The reflection tools here are inspired by <a href="https://qwintzbeatz.github.io/AROHA/" target="_blank" rel="noreferrer">AROHA — The Unified Frequency Spectrum</a>. The source resource remains available above for its wider cultural, seasonal, arts, language, and learning material.</p>`;

  const showQuote = () => { const q = AROHA_WHakatauki[idx]; $('#aqtitle').textContent = q.mi; $('#aqtitle').lang = 'mi'; $('.aroha-translation').textContent = q.en; $('#aqtitle').nextElementSibling.nextElementSibling.textContent = q.note; saveArohaQuote(idx); };
  $('#aqnext').onclick = () => { idx = (idx + 1) % AROHA_WHakatauki.length; showQuote(); };
  $('#aqread').onclick = () => {
    if (!('speechSynthesis' in window)) { toast('Read aloud is not supported in this browser.'); return; }
    window.speechSynthesis.cancel(); const q = AROHA_WHakatauki[idx];
    const mi = new SpeechSynthesisUtterance(q.mi); mi.lang = 'id-ID'; mi.rate = 0.82;
    const en = new SpeechSynthesisUtterance(q.en); en.lang = 'en-NZ'; en.rate = 0.92;
    mi.onend = () => window.speechSynthesis.speak(en); window.speechSynthesis.speak(mi);
  };
  let pathMode = 'week';
  const renderPath = () => {
    const byKey = key => AROHA_CENTRES.find(c => c.key === key);
    let centres = pathMode === 'week' ? [...AROHA_CENTRES.slice(weekday), ...AROHA_CENTRES.slice(0, weekday)] : AROHA_ASCENDING.map(byKey);
    if (pathMode === 'down') centres.reverse();
    $('#apath').innerHTML = centres.map(c => `<li style="--center-color:${c.color}"><b>${esc(c.day)} · ${esc(c.name)}</b><span>${esc(c.focus)}</span></li>`).join('');
    $$('[data-path]').forEach(b => b.classList.toggle('active', b.dataset.path === pathMode));
  };
  $$('[data-path]').forEach(b => b.onclick = () => { pathMode = b.dataset.path; renderPath(); }); renderPath();
  $$('[data-check]').forEach(b => b.onclick = () => {
    const state = practiceState(), k = localDayKey(), set = new Set(state[k] || []);
    if (set.has(b.dataset.check)) set.delete(b.dataset.check); else set.add(b.dataset.check);
    if (set.size) state[k] = [...set]; else delete state[k];
    localStorage.setItem('cf_aroha_practice', JSON.stringify(state));
    const on = set.has(b.dataset.check); b.classList.toggle('done', on); b.setAttribute('aria-pressed', String(on)); $('#astreak').textContent = streakCount(state);
  });
  let phase = 0, remaining = 30, paused = false;
  const sessionCentres = AROHA_ASCENDING.map(key => AROHA_CENTRES.find(c => c.key === key));
  const speak = () => { if (!$('#avoice').checked || !('speechSynthesis' in window)) return; window.speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(`${sessionCentres[phase].name}. ${sessionCentres[phase].focus}`); u.lang = 'en-NZ'; window.speechSynthesis.speak(u); };
  const paintPhase = () => { $('#aphase').textContent = `Phase ${phase + 1} of ${sessionCentres.length}`; $('#aphasename').textContent = sessionCentres[phase].name; $('#aphasedesc').textContent = sessionCentres[phase].focus; $('#atimer').textContent = `${remaining} seconds`; $('#aprogress').style.width = `${(30 - remaining) / 30 * 100}%`; };
  const nextPhase = () => { phase++; remaining = 30; if (phase >= sessionCentres.length) { stopArohaSession(); healingSounds.stop(); $('#asession').hidden = true; toast('Guided reflection complete.'); return; } paintPhase(); speak(); };
  $('#astart').onclick = () => { if (beats.enabled && beats.current !== 'none') beats.play(beats.current); stopArohaSession(); phase = 0; remaining = 30; paused = false; $('#asession').hidden = false; $('#apause').textContent = 'Pause'; paintPhase(); speak(); arohaSessionTimer = setInterval(() => { if (paused) return; remaining--; if (remaining <= 0) nextPhase(); else paintPhase(); }, 1000); };
  $('#apause').onclick = () => { paused = !paused; $('#apause').textContent = paused ? 'Resume' : 'Pause'; if (paused && 'speechSynthesis' in window) window.speechSynthesis.pause(); else if ('speechSynthesis' in window) window.speechSynthesis.resume(); };
  $('#askip').onclick = nextPhase;
  $('#aend').onclick = () => { stopArohaSession(); $('#asession').hidden = true; };
healingSounds.stop();
}

/* ================= Router ================= */
const routes = [
  [/^#\/?$/, () => clientsView()],
  [/^#\/client\/new$/, () => clientForm(null)],
  [/^#\/client\/(\d+)$/, m => clientView(+m[1])],
  [/^#\/client\/(\d+)\/edit$/, m => clientForm(+m[1])],
  [/^#\/note\/(\d+)\/(new|\d+)$/, m => noteForm(+m[1], m[2] === 'new' ? null : +m[2])],
  [/^#\/reminders$/, () => remindersView()],
  [/^#\/aroha$/, () => arohaView()],
  [/^#\/settings$/, () => settingsView()],
];
async function route() {
  if (locked) return;
  if (leaveNote) { const f = leaveNote; leaveNote = null; await f(); }
  applyDailyColor();
  if (!location.hash.startsWith('#/aroha')) stopArohaSession();
  stopDictation();
  const h = location.hash || '#/';
  for (const [re, fn] of routes) { const m = h.match(re); if (m) { await fn(m); break; } }
  const tab = h.startsWith('#/reminders') ? 'reminders' : h.startsWith('#/settings') ? 'settings' : h.startsWith('#/aroha') ? 'aroha' : 'clients';
  $$('#tabs a').forEach(a => a.classList.toggle('active', a.dataset.tab === tab));
  app.classList.remove('enter'); void app.offsetWidth; app.classList.add('enter');
  window.scrollTo(0, 0);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return; }
  applyDailyColor();
  if (hasPin() && !locked && Date.now() - hiddenAt > 60000) lock();
  else if (!locked) checkReminders();
});
window.addEventListener('hashchange', route);

(async function init() {
  try { await dbReady; } catch { app.innerHTML = '<p class="empty">Case Flow can’t store data in this browser. Turn off private browsing and try again.</p>'; return; }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
  await initCloud().catch(() => {});
  if (hasPin()) lock(); else { route(); checkReminders(); }
  setInterval(checkReminders, 15000);
  beats.init();
  setInterval(() => {
    if (applyDailyColor() && location.hash === '#/aroha' && !locked) arohaView();
  }, 60000);
})();
