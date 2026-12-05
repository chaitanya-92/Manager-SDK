begin;
create table if not exists public.manager_sdk_signing_identities (
 package_id text primary key check (length(package_id) between 3 and 255),
 created_at timestamptz not null default now(),
 sealed jsonb not null check (jsonb_typeof(sealed)='object' and octet_length(sealed::text)<=64000)
);
alter table public.manager_sdk_signing_identities enable row level security;
revoke all on public.manager_sdk_signing_identities from public,anon,authenticated,service_role;
grant select,insert on public.manager_sdk_signing_identities to service_role;
commit;
