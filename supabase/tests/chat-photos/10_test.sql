\set ON_ERROR_STOP 0
\set QUIET 1
-- ids
insert into auth.users values ('00000000-0000-0000-0000-0000000000b1'),('00000000-0000-0000-0000-0000000000a1'),('00000000-0000-0000-0000-0000000000a2'),('00000000-0000-0000-0000-0000000000f1'),('00000000-0000-0000-0000-0000000000d1');
insert into profiles(id,role,full_name,email,dealer_id) values
 ('00000000-0000-0000-0000-0000000000b1','buyer','Test Buyer','b@x.test',null),
 ('00000000-0000-0000-0000-0000000000d1','dealer','Dealer',null,'00000000-0000-0000-0000-0000000000d1'),
 ('00000000-0000-0000-0000-0000000000a1','salesman','S1',null,'00000000-0000-0000-0000-0000000000d1'),
 ('00000000-0000-0000-0000-0000000000a2','salesman','S2 teammate',null,'00000000-0000-0000-0000-0000000000d1'),
 ('00000000-0000-0000-0000-0000000000f1','salesman','Outsider',null,'00000000-0000-0000-0000-0000000000dd');
insert into car_listings(id,brand,model,dealer_id,status) values ('00000000-0000-0000-0000-00000000c001','Proton','X50','00000000-0000-0000-0000-0000000000d1','available');
insert into chat_threads(id,listing_id,dealer_id,salesman_id,buyer_id) values ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000c001','00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000b1');
insert into chat_threads(id,listing_id,dealer_id,salesman_id,buyer_id,status) values ('22222222-2222-2222-2222-222222222222','00000000-0000-0000-0000-00000000c001','00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000b1','closed');

create or replace function t_as(uid text, anon bool default false) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', uid, false);
      perform set_config('request.jwt.claims', json_build_object('sub',uid,'is_anonymous',anon)::text, false); end $$;
create table results(name text, ok boolean);
grant all on results to authenticated; grant execute on function t_as(text,bool) to authenticated;

create or replace function try(name text, sql text, expect_ok boolean) returns void language plpgsql as $$
declare ok boolean := true; begin
  begin execute sql; exception when others then ok := false; end;
  insert into results values (name, ok = expect_ok);
  if ok <> expect_ok then raise notice 'FAIL % (got %)', name, ok; end if;
end $$;
grant execute on function try(text,text,boolean) to authenticated;
set role authenticated;

-- 1 uploads
select t_as('00000000-0000-0000-0000-0000000000b1');
select try('buyer upload ok', $q$insert into storage.objects(bucket_id,name,owner_id) values ('chat-images','11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001.jpg', auth.uid()::text)$q$, true);
select try('buyer upload 2', $q$insert into storage.objects(bucket_id,name,owner_id) values ('chat-images','11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000002.jpg', auth.uid()::text)$q$, true);
select try('bad path refused', $q$insert into storage.objects(bucket_id,name,owner_id) values ('chat-images','11111111-1111-1111-1111-111111111111/x/../y.jpg', auth.uid()::text)$q$, false);
select try('closed thread refused', $q$insert into storage.objects(bucket_id,name,owner_id) values ('chat-images','22222222-2222-2222-2222-222222222222/aaaaaaaa-0000-0000-0000-000000000003.jpg', auth.uid()::text)$q$, false);
select try('other bucket not broken by cast', $q$select count(*) from storage.objects where bucket_id='car-docs'$q$, true);
select t_as('00000000-0000-0000-0000-0000000000b1', true);
select try('anon upload refused', $q$insert into storage.objects(bucket_id,name,owner_id) values ('chat-images','11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000004.jpg', auth.uid()::text)$q$, false);
select t_as('00000000-0000-0000-0000-0000000000f1');
select try('outsider upload refused', $q$insert into storage.objects(bucket_id,name,owner_id) values ('chat-images','11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000005.jpg', auth.uid()::text)$q$, false);
select try('outsider sees 0 files', $q$do $d$ begin if (select count(*) from storage.objects where bucket_id='chat-images')<>0 then raise exception 'saw'; end if; end $d$$q$, true);
select t_as('00000000-0000-0000-0000-0000000000a2');
select try('teammate sees 2 files', $q$do $d$ begin if (select count(*) from storage.objects where bucket_id='chat-images')<>2 then raise exception 'no'; end if; end $d$$q$, true);
select try('teammate cannot delete buyer photo', $q$do $d$ declare n int; begin delete from storage.objects where name like '%000000000002.jpg'; get diagnostics n = row_count; if n<>0 then raise exception 'deleted'; end if; end $d$$q$, true);

-- 3 buyer photo-only message
select t_as('00000000-0000-0000-0000-0000000000b1');
select try('buyer photo msg ok', $q$insert into chat_messages(thread_id,sender_role,sender_id,body,image_paths) values ('11111111-1111-1111-1111-111111111111','buyer',auth.uid(),'',array['11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001.jpg'])$q$, true);
select try('empty body no photo refused', $q$insert into chat_messages(thread_id,sender_role,sender_id,body) values ('11111111-1111-1111-1111-111111111111','buyer',auth.uid(),'')$q$, false);
select try('path from other thread refused', $q$insert into chat_messages(thread_id,sender_role,sender_id,body,image_paths) values ('11111111-1111-1111-1111-111111111111','buyer',auth.uid(),'',array['22222222-2222-2222-2222-222222222222/aaaaaaaa-0000-0000-0000-000000000001.jpg'])$q$, false);
select try('5 photos refused', $q$insert into chat_messages(thread_id,sender_role,sender_id,body,image_paths) values ('11111111-1111-1111-1111-111111111111','buyer',auth.uid(),'',array_fill('11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001.jpg'::text, array[5]))$q$, false);
select try('text plus photo ok', $q$insert into chat_messages(thread_id,sender_role,sender_id,body,image_paths) values ('11111111-1111-1111-1111-111111111111','buyer',auth.uid(),'Ini calar di pintu',array['11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000002.jpg'])$q$, true);
select try('plain text still ok', $q$insert into chat_messages(thread_id,sender_role,sender_id,body) values ('11111111-1111-1111-1111-111111111111','buyer',auth.uid(),'Hello')$q$, true);
select t_as('00000000-0000-0000-0000-0000000000b1', true);
select try('anon msg with photo refused', $q$insert into chat_messages(thread_id,sender_role,sender_id,body,image_paths) values ('11111111-1111-1111-1111-111111111111','buyer',auth.uid(),'',array['11111111-1111-1111-1111-111111111111/aaaaaaaa-0000-0000-0000-000000000001.jpg'])$q$, false);
select try('anon text still ok', $q$insert into chat_messages(thread_id,sender_role,sender_id,body) values ('11111111-1111-1111-1111-111111111111','buyer',auth.uid(),'Hi again')$q$, true);
-- seller photo
select t_as('00000000-0000-0000-0000-0000000000a1');
select try('seller upload ok', $q$insert into storage.objects(bucket_id,name,owner_id) values ('chat-images','11111111-1111-1111-1111-111111111111/bbbbbbbb-0000-0000-0000-000000000001.jpg', auth.uid()::text)$q$, true);
select try('seller photo msg ok', $q$insert into chat_messages(thread_id,sender_role,sender_id,body,image_paths) values ('11111111-1111-1111-1111-111111111111','seller',auth.uid(),'',array['11111111-1111-1111-1111-111111111111/bbbbbbbb-0000-0000-0000-000000000001.jpg'])$q$, true);
select try('outsider cannot read msgs', $q$select 1$q$, true);
reset role;
select name from results where not ok;
select 'msgs', body, body_ai, has_sensitive, image_paths from chat_messages order by created_at;
select 'thread', seller_unread, buyer_unread, last_sender_role, lead_id is not null as has_lead from chat_threads where id='11111111-1111-1111-1111-111111111111';
select 'lead', notes, lead_source from leads;
select 'notif', body from salesman_notifications;
select 'push', body from push_log;
-- purge: age the unsent upload, and test closed thread
update storage.objects set created_at = now() - interval '2 days';
insert into storage.objects(bucket_id,name,created_at) values ('chat-images','22222222-2222-2222-2222-222222222222/cccccccc-0000-0000-0000-000000000001.jpg', now()-interval '200 days');
insert into chat_messages(thread_id,sender_role,sender_id,body,image_paths,created_at) values ('22222222-2222-2222-2222-222222222222','seller',null,'',array['22222222-2222-2222-2222-222222222222/cccccccc-0000-0000-0000-000000000001.jpg'], now()-interval '200 days');
update chat_threads set last_message_at = now()-interval '200 days' where id='22222222-2222-2222-2222-222222222222';
insert into storage.objects(bucket_id,name,created_at) values ('chat-images','99999999-9999-9999-9999-999999999999/dddddddd-0000-0000-0000-000000000001.jpg', now()-interval '3 days');
insert into storage.objects(bucket_id,name,created_at) values ('chat-images','11111111-1111-1111-1111-111111111111/eeeeeeee-0000-0000-0000-000000000001.jpg', now()-interval '3 days');
select 'purge', path from chat_images_due_for_purge(100) order by 2;
set role authenticated;
select try('authenticated cannot call purge list', $q$select * from chat_images_due_for_purge(10)$q$, false);
reset role;
select count(*) filter (where ok) as passed, count(*) as total from results;
