-- HARDEN (24 Dec 2026): scheduled jobs wait up to 60 seconds for the server function they call.
--
-- Why: pg_net gives up after 5 seconds unless told otherwise. The function carries on and finishes,
-- but the call is recorded as failed, so the daily check reported failures that had not happened
-- (the auto-post run takes up to about 20 seconds when there is a car to post).
--
-- How it connects: rewrites the command of every cron.job that calls a function with net.http_post
-- and has no timeout yet. Job names, times and what they send stay as they are.
-- Undo: the same statement with the ", timeout_milliseconds := 60000" text removed from each command.
-- APPLIED 2026-12-27 ~00:15 UTC with the release, nobody live. Safe to run twice.
select cron.alter_job(
  job_id  := jobid,
  command := regexp_replace(command, $re$(body\s*:=\s*'[^']*'(::jsonb)?)$re$, '\1, timeout_milliseconds := 60000')
)
from cron.job
where command like '%net.http_post(%'
  and command not like '%timeout_milliseconds%';
