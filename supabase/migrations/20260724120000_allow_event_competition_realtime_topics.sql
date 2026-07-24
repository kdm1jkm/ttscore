drop policy if exists "authenticated users receive room broadcasts"
on realtime.messages;

create policy "authenticated users receive room broadcasts"
on realtime.messages for select to authenticated
using (
  (
    realtime.topic() like 'room:%'
    or realtime.topic() like 'event:%'
    or realtime.topic() like 'competition:%'
  )
  and realtime.messages.extension = 'broadcast'
);
