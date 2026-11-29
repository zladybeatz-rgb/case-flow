# Set up email login, cloud sync, and push reminders

Case Flow currently stores data locally. This optional Supabase setup adds email/password accounts, syncs clients, notes, and reminders, and sends generic push alerts for due reminders. It does not upload the AROHA reflection history or the screen-lock PIN.

## 1. Create the Supabase project

Create a project at [supabase.com](https://supabase.com/). In **Project Settings → API**, copy the project URL and the publishable/anon key. These two values are safe for the browser when Row Level Security is enabled; never put a service-role/secret key in the app.

In **SQL Editor**, run [`supabase/migrations/202611290001_caseflow_cloud.sql`](supabase/migrations/202611290001_caseflow_cloud.sql).

In **Authentication → URL Configuration**, set the Site URL and allowed redirect URL to the deployed app, for this repository:

```text
https://zladybeatz-rgb.github.io/case-flow/
```

Enable Email under **Authentication → Sign In / Providers**. Email confirmation is recommended. For reliable confirmation and password-reset email delivery, configure SMTP in Supabase Auth.

## 2. Add the public browser configuration

Edit `supabase-config.js` and set the URL and publishable/anon key:

```js
window.CASEFLOW_SUPABASE = {
  url: 'https://YOUR-PROJECT-REF.supabase.co',
  anonKey: 'YOUR-PUBLISHABLE-OR-ANON-KEY',
  vapidPublicKey: 'YOUR-VAPID-PUBLIC-KEY',
};
```

The VAPID key is added in the next step. These are public client settings. Do not add a Supabase service-role key to this file.

## 3. Configure the push sender

Generate a VAPID public/private key pair with the `web-push` CLI (`npx web-push generate-vapid-keys`). Put the **public** key in `supabase-config.js`. Keep the **private** key on the server only.

Install or run the Supabase CLI, log in, and link this folder to your project. Then set Edge Function secrets and deploy the function:

```powershell
npx supabase login
npx supabase link --project-ref YOUR-PROJECT-REF
npx supabase secrets set VAPID_PUBLIC_KEY="YOUR-PUBLIC-KEY" VAPID_PRIVATE_KEY="YOUR-PRIVATE-KEY" VAPID_SUBJECT="mailto:YOUR-EMAIL" CRON_SECRET="A-LONG-RANDOM-SECRET"
npx supabase functions deploy send-due-reminders
```

The function also needs `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` available as server-side secrets. Supabase normally provides these to Edge Functions; if not, set them in the function secrets dashboard. Never expose the service-role key in GitHub Pages or `supabase-config.js`.

## 4. Schedule the sender once per minute

Enable the `pg_cron`, `pg_net`, and `vault` extensions in the Supabase database. In the SQL Editor, store the project URL and the same `CRON_SECRET` from step 3 in Vault, then create the job below. Replace the sample values before running it:

```sql
select vault.create_secret('https://YOUR-PROJECT-REF.supabase.co', 'caseflow_project_url');
select vault.create_secret('YOUR-LONG-RANDOM-SECRET', 'caseflow_cron_secret');

select cron.schedule(
  'caseflow-send-due-reminders',
  '* * * * *',
  $$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'caseflow_project_url') || '/functions/v1/send-due-reminders',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'caseflow_cron_secret')
      ),
      body := '{}'::jsonb
    ) as request_id;
  $$
);
```

## 5. Publish and sign in

Commit/publish the app files to GitHub Pages. On the device that has your current notes, open **Settings → Email login and cloud sync**, create an account, confirm the email if requested, then sign in. Its local clients, notes, and reminders merge into that account. Sign in on another device to bring them across. Keep using **Sync now** if a device has been offline; connected edits also sync automatically.

On every device that should receive alerts, install Case Flow (on iPhone, use **Add to Home Screen** with iOS 16.4 or later), sign in, and tap **Enable push reminders**. Allow notifications when prompted.

## Privacy

Cloud sync stores the app records as readable JSON in your Supabase project. Supabase Auth and row-level security restrict each account to its own row, but this is **not end-to-end encryption**: the project owner can access the stored content. Case notes can contain sensitive information; use cloud sync only if it meets your organisation's privacy and data-hosting requirements. Push messages intentionally contain no client name or reminder title.
