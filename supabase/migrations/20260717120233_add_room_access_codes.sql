create table public.room_access_codes (
  access_code text primary key check (access_code ~ '^[A-Za-z0-9_-]{22}$'),
  room_id uuid not null references public.rooms(room_id) on delete cascade,
  access_mode text not null check (access_mode in ('edit', 'view')),
  unique (room_id, access_mode)
);

alter table public.room_access_codes enable row level security;
revoke all on public.room_access_codes from anon, authenticated;

create function public.create_room_with_access_codes(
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

revoke all on function public.create_room_with_access_codes(uuid, jsonb, text, text)
from public, anon, authenticated;
grant execute on function public.create_room_with_access_codes(uuid, jsonb, text, text)
to service_role;
