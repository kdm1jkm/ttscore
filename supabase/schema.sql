create table if not exists public.rooms (
  room_id uuid primary key,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  revision bigint not null default 1 check (revision >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.room_access_codes (
  access_code text primary key check (access_code ~ '^[A-Za-z0-9_-]{22}$'),
  room_id uuid not null references public.rooms(room_id) on delete cascade,
  access_mode text not null check (access_mode in ('edit', 'view')),
  unique (room_id, access_mode)
);

create table if not exists public.rate_limit_buckets (
  bucket_key text primary key check (char_length(bucket_key) <= 200),
  request_count integer not null check (request_count > 0),
  reset_at timestamptz not null
);

alter table public.rooms enable row level security;
alter table public.room_access_codes enable row level security;
alter table public.rate_limit_buckets enable row level security;
revoke all on public.rooms, public.room_access_codes, public.rate_limit_buckets from anon, authenticated;

drop policy if exists "authenticated users receive room broadcasts"
on realtime.messages;
create policy "authenticated users receive room broadcasts"
on realtime.messages for select to authenticated
using (
  realtime.topic() like 'room:%'
  and realtime.messages.extension = 'broadcast'
);

drop function if exists public.replace_room_document(uuid, bigint, jsonb);

create or replace function public.replace_room_document(
  p_room_id uuid,
  p_room_code text,
  p_expected_revision bigint,
  p_data jsonb,
  p_change jsonb
)
returns setof public.rooms
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
declare
  expected_room_code text;
  message_id uuid;
  room_topic text;
  updated_room public.rooms%rowtype;
begin
  expected_room_code := translate(
    rtrim(encode(uuid_send(p_room_id), 'base64'), '='),
    '+/',
    '-_'
  );
  if p_room_code is distinct from expected_room_code then
    raise exception 'room code does not match room id' using errcode = '22023';
  end if;

  update public.rooms
  set data = p_data,
      revision = revision + 1,
      updated_at = now()
  where room_id = p_room_id
    and revision = p_expected_revision
  returning * into updated_room;

  if not found then
    return;
  end if;

  message_id := gen_random_uuid();
  room_topic := 'room:' || p_room_code;
  perform set_config('realtime.topic', room_topic, true);
  insert into realtime.messages (
    id,
    payload,
    event,
    topic,
    private,
    extension
  ) values (
    message_id,
    jsonb_build_object(
      'id', message_id,
      'roomCode', p_room_code,
      'revision', updated_room.revision,
      'change', p_change
    ),
    'room:changed',
    room_topic,
    true,
    'broadcast'
  );

  return next updated_room;
end;
$$;

create or replace function public.create_room_with_access_codes(
  p_room_id uuid,
  p_data jsonb,
  p_edit_code text,
  p_view_code text
)
returns setof public.rooms
language plpgsql
set search_path = public
as $$
begin
  if p_edit_code = p_view_code then
    raise exception 'Editor and viewer codes must differ.';
  end if;

  insert into rooms (room_id, data)
  values (p_room_id, p_data);

  insert into room_access_codes (access_code, room_id, access_mode)
  values
    (p_edit_code, p_room_id, 'edit'),
    (p_view_code, p_room_id, 'view');

  return query
  select * from rooms where room_id = p_room_id;
end;
$$;

create or replace function public.consume_rate_limit(
  p_bucket_key text,
  p_max integer,
  p_window_ms integer
)
returns boolean
language plpgsql
set search_path = public
as $$
declare
  current_bucket rate_limit_buckets%rowtype;
begin
  if p_max < 1 or p_window_ms < 1 then return false; end if;
  delete from rate_limit_buckets where reset_at <= now() - interval '1 minute';
  insert into rate_limit_buckets (bucket_key, request_count, reset_at)
  values (p_bucket_key, 1, now() + p_window_ms * interval '1 millisecond')
  on conflict (bucket_key) do update set
    request_count = case
      when rate_limit_buckets.reset_at <= now() then 1
      else rate_limit_buckets.request_count + 1
    end,
    reset_at = case
      when rate_limit_buckets.reset_at <= now() then excluded.reset_at
      else rate_limit_buckets.reset_at
    end
  returning * into current_bucket;
  return current_bucket.request_count <= p_max;
end;
$$;

revoke all on function public.replace_room_document(
  uuid, text, bigint, jsonb, jsonb
)
from public, anon, authenticated;
revoke all on function public.create_room_with_access_codes(uuid, jsonb, text, text)
from public, anon, authenticated;
revoke all on function public.consume_rate_limit(text, integer, integer)
from public, anon, authenticated;
grant execute on function public.replace_room_document(
  uuid, text, bigint, jsonb, jsonb
)
to service_role;
grant execute on function public.create_room_with_access_codes(uuid, jsonb, text, text)
to service_role;
grant execute on function public.consume_rate_limit(text, integer, integer)
to service_role;
