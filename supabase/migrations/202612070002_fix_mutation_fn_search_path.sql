-- Remediate Supabase Security Advisor lint 0011_function_search_path_mutable
-- Preserves exact append-only enforcement behavior while fixing search_path = ''.

create or replace function private.forbid_status_event_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'status_events is append-only and cannot be modified or deleted';
end;
$$;
