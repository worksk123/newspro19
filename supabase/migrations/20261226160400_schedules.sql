-- Housekeeping. Scheduled stories become visible on time even without this job;
-- it records the change of status and removes expired visitor codes.
create extension if not exists pg_cron;
select cron.schedule('newspro-publish-due', '*/5 * * * *', 'select public.publish_due()');
select cron.schedule('newspro-purge', '30 20 * * *', 'select private.purge()');
