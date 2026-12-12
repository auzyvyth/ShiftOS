-- RT-LOANCHECK (owner, 2026-12-13: "make the opened and answering live too").
-- The seller's lead card follows a loan check link live: opened, each step,
-- done. rt_notify (IO-2) broadcasts {op, id, key, table} on the private topic
-- rt:loan_checks:salesman_id:<seller>; the seller's app re-reads the row
-- through RLS, so no buyer data rides on the message. rt_topic_allowed already
-- lets a user hear a topic whose last part is their own id.
-- Volume: the buyer page stamps progress once per step (loan_check_link_progress),
-- so a check is a handful of messages.

drop trigger if exists trg_rt_loan_checks on public.loan_checks;
create trigger trg_rt_loan_checks
  after insert or update or delete on public.loan_checks
  for each row execute function public.rt_notify('salesman_id');
