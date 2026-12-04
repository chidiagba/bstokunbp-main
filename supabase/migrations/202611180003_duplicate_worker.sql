begin;
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
-- Worker credentials are installed separately into Supabase Vault. Nothing
-- secret is embedded in a migration or shipped in the mobile application.
select cron.schedule('bstokunbo-duplicate-checks','* * * * *',$job$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name='duplicate_worker_url'),
    headers := jsonb_build_object('Content-Type','application/json',
      'Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='duplicate_worker_anon_key'),
      'x-duplicate-worker-secret',(select decrypted_secret from vault.decrypted_secrets where name='duplicate_worker_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 120000
  ) where exists(select 1 from public.duplicate_check_jobs where attempts<8 and available_at<=now()
      and (leased_until is null or leased_until<now()))
    and exists(select 1 from vault.decrypted_secrets where name='duplicate_worker_secret');
$job$);
commit;
