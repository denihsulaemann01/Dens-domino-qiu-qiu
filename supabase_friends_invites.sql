-- Domino Gaple: friends and room invitations
create table if not exists public.player_friends (
  user_a uuid not null references auth.users(id) on delete cascade,
  user_b uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_a,user_b),
  constraint player_friends_order check (user_a < user_b)
);
create table if not exists public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  receiver_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  unique(sender_id,receiver_id),
  check(sender_id <> receiver_id)
);
create table if not exists public.gaple_room_invites (
  id uuid primary key default gen_random_uuid(),
  inviter_id uuid not null references auth.users(id) on delete cascade,
  invited_id uuid not null references auth.users(id) on delete cascade,
  match_id uuid not null references public.matches(id) on delete cascade,
  room_code text not null,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now()
);
alter table public.player_friends enable row level security;
alter table public.friend_requests enable row level security;
alter table public.gaple_room_invites enable row level security;
revoke all on public.player_friends, public.friend_requests, public.gaple_room_invites from anon, authenticated;

create or replace function public.send_friend_request(p_friend_player_id bigint)
returns void language plpgsql security definer set search_path=public as $$
declare v_me uuid:=auth.uid(); v_target uuid;
begin
 if v_me is null then raise exception 'Silakan login.'; end if;
 select id into v_target from profiles where player_id::text=p_friend_player_id::text and role='player';
 if v_target is null then raise exception 'ID pemain tidak ditemukan.'; end if;
 if v_target=v_me then raise exception 'Tidak bisa menambahkan diri sendiri.'; end if;
 if exists(select 1 from player_friends where user_a=least(v_me,v_target) and user_b=greatest(v_me,v_target)) then raise exception 'Pemain sudah menjadi teman.'; end if;
 insert into friend_requests(sender_id,receiver_id,status) values(v_me,v_target,'pending')
 on conflict(sender_id,receiver_id) do update set status='pending',created_at=now();
end $$;

create or replace function public.respond_friend_request(p_request_id uuid,p_accept boolean)
returns void language plpgsql security definer set search_path=public as $$
declare v_sender uuid;
begin
 update friend_requests set status=case when p_accept then 'accepted' else 'declined' end
 where id=p_request_id and receiver_id=auth.uid() and status='pending'
 returning sender_id into v_sender;
 if v_sender is null then raise exception 'Permintaan teman tidak ditemukan.'; end if;
 if p_accept then
  insert into player_friends(user_a,user_b) values(least(auth.uid(),v_sender),greatest(auth.uid(),v_sender)) on conflict do nothing;
 end if;
end $$;

create or replace function public.list_friend_requests()
returns table(request_id uuid,direction text,player_user_id uuid,username text,player_id bigint)
language sql security definer set search_path=public as $$
 select fr.id,'incoming'::text,fr.sender_id,p.username,p.player_id::bigint
 from friend_requests fr join profiles p on p.id=fr.sender_id
 where fr.receiver_id=auth.uid() and fr.status='pending'
 union all
 select fr.id,'outgoing'::text,fr.receiver_id,p.username,p.player_id::bigint
 from friend_requests fr join profiles p on p.id=fr.receiver_id
 where fr.sender_id=auth.uid() and fr.status='pending';
$$;

create or replace function public.list_friends()
returns table(friend_user_id uuid,username text,player_id bigint)
language sql security definer set search_path=public as $$
 select p.id,p.username,p.player_id::bigint from player_friends f
 join profiles p on p.id=case when f.user_a=auth.uid() then f.user_b else f.user_a end
 where f.user_a=auth.uid() or f.user_b=auth.uid()
 order by p.username;
$$;

create or replace function public.remove_friend(p_friend_user_id uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
 delete from player_friends where user_a=least(auth.uid(),p_friend_user_id) and user_b=greatest(auth.uid(),p_friend_user_id);
 if not found then raise exception 'Teman tidak ditemukan.'; end if;
end $$;

create or replace function public.send_gaple_invite(p_friend_user_id uuid,p_match_id uuid)
returns void language plpgsql security definer set search_path=public as $$
declare v_room text;
begin
 if not exists(select 1 from player_friends where user_a=least(auth.uid(),p_friend_user_id) and user_b=greatest(auth.uid(),p_friend_user_id)) then raise exception 'Pemain tersebut belum menjadi teman.'; end if;
 select room_code into v_room from matches where id=p_match_id and host_id=auth.uid() and status='waiting';
 if v_room is null then raise exception 'Room tidak ditemukan atau bukan room milikmu.'; end if;
 insert into gaple_room_invites(inviter_id,invited_id,match_id,room_code) values(auth.uid(),p_friend_user_id,p_match_id,v_room);
end $$;

create or replace function public.list_pending_gaple_invites()
returns table(invite_id uuid,room_code text,inviter_name text)
language sql security definer set search_path=public as $$
 select i.id,i.room_code,p.username from gaple_room_invites i
 join profiles p on p.id=i.inviter_id
 join matches m on m.id=i.match_id and m.status='waiting'
 where i.invited_id=auth.uid() and i.status='pending'
 order by i.created_at desc;
$$;

create or replace function public.respond_gaple_invite(p_invite_id uuid,p_accept boolean)
returns text language plpgsql security definer set search_path=public as $$
declare v_code text;
begin
 update gaple_room_invites set status=case when p_accept then 'accepted' else 'declined' end
 where id=p_invite_id and invited_id=auth.uid() and status='pending'
 returning room_code into v_code;
 if v_code is null then raise exception 'Undangan sudah tidak tersedia.'; end if;
 return v_code;
end $$;

revoke all on function public.send_friend_request(bigint), public.respond_friend_request(uuid,boolean), public.list_friend_requests(), public.list_friends(), public.remove_friend(uuid), public.send_gaple_invite(uuid,uuid), public.list_pending_gaple_invites(), public.respond_gaple_invite(uuid,boolean) from public, anon;
grant execute on function public.send_friend_request(bigint), public.respond_friend_request(uuid,boolean), public.list_friend_requests(), public.list_friends(), public.remove_friend(uuid), public.send_gaple_invite(uuid,uuid), public.list_pending_gaple_invites(), public.respond_gaple_invite(uuid,boolean) to authenticated;
