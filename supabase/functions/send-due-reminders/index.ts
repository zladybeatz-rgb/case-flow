import { createClient } from 'npm:@supabase/supabase-js@2';
import webPush from 'npm:web-push@3.6.7';

const corsHeaders = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret' };

function nextDailyTime(previousMs: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(previousMs));
  const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
  const wallTime = Date.UTC(+p.year, +p.month - 1, +p.day + 1, +p.hour, +p.minute, +p.second);
  let candidate = wallTime;
  for (let i = 0; i < 3; i++) {
    const q = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date(candidate)).map(x => [x.type, x.value]));
    const displayedAsUtc = Date.UTC(+q.year, +q.month - 1, +q.day, +q.hour, +q.minute, +q.second);
    candidate += wallTime - displayedAsUtc;
  }
  return candidate;
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const cronSecret = Deno.env.get('CRON_SECRET');
  if (!cronSecret || req.headers.get('x-cron-secret') !== cronSecret) return new Response('Unauthorized', { status: 401, headers: corsHeaders });

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const publicKey = Deno.env.get('VAPID_PUBLIC_KEY');
  const privateKey = Deno.env.get('VAPID_PRIVATE_KEY');
  const subject = Deno.env.get('VAPID_SUBJECT') || 'mailto:admin@example.com';
  if (!url || !serviceKey || !publicKey || !privateKey) return new Response('Missing server configuration', { status: 500, headers: corsHeaders });

  webPush.setVapidDetails(subject, publicKey, privateKey);
  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const now = Date.now();
  const { data: accounts, error } = await db.from('caseflow_cloud').select('user_id,payload');
  if (error) return Response.json({ error: error.message }, { status: 500, headers: corsHeaders });

  let sent = 0;
  for (const account of accounts || []) {
    const records = account.payload?.records || {};
    const reminders = records.reminders || [];
    const due = reminders.filter((r: any) => !r.done && Number(r.time) <= now && r.syncId);
    if (!due.length) continue;
    const { data: subscriptions } = await db.from('push_subscriptions').select('endpoint,p256dh,auth').eq('user_id', account.user_id);
    if (!subscriptions?.length) continue;

    let changed = false;
    for (const reminder of due) {
      let delivered = false;
      for (const sub of subscriptions) {
        const claim = { user_id: account.user_id, reminder_sync_id: reminder.syncId, occurrence_ms: Number(reminder.time), endpoint: sub.endpoint };
        const { error: claimError } = await db.from('reminder_deliveries').insert(claim);
        if (claimError?.code === '23505') continue;
        if (claimError) continue;
        try {
          await webPush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify({
            title: 'Case Flow reminder', body: 'A reminder is due. Open Case Flow to view it.', tag: `caseflow-${reminder.syncId}`,
          }));
          sent++; delivered = true;
        } catch (err) {
          await db.from('reminder_deliveries').delete().match(claim);
          const status = (err as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) await db.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
        }
      }
      if (delivered) {
        if (reminder.repeatDaily) {
          let next = nextDailyTime(Number(reminder.time), reminder.timeZone || 'UTC');
          while (next <= now) next = nextDailyTime(next, reminder.timeZone || 'UTC');
          reminder.time = next;
        } else reminder.done = true;
        reminder._syncUpdatedAt = Date.now();
        changed = true;
      }
    }
    if (changed) {
      const { error: saveError } = await db.from('caseflow_cloud').update({ payload: account.payload, updated_at: new Date().toISOString() }).eq('user_id', account.user_id);
      if (saveError) console.error('Unable to update reminder state', account.user_id, saveError.message);
    }
  }
  return Response.json({ sent }, { headers: corsHeaders });
});
