-- Enable pg_cron and pg_net extensions
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Schedule the caseflow-send-due-reminders job every minute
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