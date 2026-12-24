-- ============================================================================
-- Oscar da Família — Schema completo para Supabase (Postgres 17 + Realtime)
-- Seguro por padrão: RLS ativado em todas as tabelas públicas, voto 100% secreto,
-- bloqueio de autovoto e controle de abertura de votação (24/12/2026 às 19:30)
-- validados diretamente no servidor do banco.
-- ============================================================================

create schema if not exists private;
revoke all on schema private from public;
revoke all on schema private from anon, authenticated;

-- 1. Segredo do Organizador (PIN da cerimônia / painel — padrão '2026')
create table if not exists private.organizer_secrets (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

insert into private.organizer_secrets (key, value)
values ('organizer_pin', '2026')
on conflict (key) do nothing;

-- 2. Sessões dos votantes (vincula cada integrante ao celular, sem expor token)
create table if not exists public.voter_sessions (
  voter_id text primary key,
  device_token text not null,
  completed_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.voter_sessions enable row level security;
revoke all on table public.voter_sessions from anon, authenticated;

-- 3. Progresso público ao vivo (SEM expor os votos secretos!)
create table if not exists public.voter_progress (
  voter_id text primary key,
  votes_count integer not null default 0,
  completed boolean not null default false,
  completed_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.voter_progress enable row level security;
grant select on table public.voter_progress to anon, authenticated;

drop policy if exists "Public can read voter progress" on public.voter_progress;
create policy "Public can read voter progress"
  on public.voter_progress
  for select
  to anon, authenticated
  using (true);

-- 4. Votos secretos (nenhum acesso direto via REST — somente via RPCs validadas)
create table if not exists public.votes (
  id bigint generated always as identity primary key,
  voter_id text not null,
  category_id text not null,
  nominee_id text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint votes_voter_category_unique unique (voter_id, category_id),
  constraint votes_no_self_vote check (voter_id <> nominee_id)
);

create index if not exists votes_category_id_idx on public.votes (category_id);

alter table public.votes enable row level security;
revoke all on table public.votes from anon, authenticated;

-- 5. Configurações sincronizadas (casais concorrentes + horário de liberação)
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.app_settings enable row level security;
grant select on table public.app_settings to anon, authenticated;

drop policy if exists "Public can read app settings" on public.app_settings;
create policy "Public can read app settings"
  on public.app_settings
  for select
  to anon, authenticated
  using (true);

insert into public.app_settings (key, value)
values ('couples', '[]'::jsonb)
on conflict (key) do nothing;

insert into public.app_settings (key, value)
values (
  'voting_schedule',
  jsonb_build_object(
    'mode', 'scheduled',
    'opensAt', '2026-12-24T19:30:00-03:00'
  )
)
on conflict (key) do nothing;

-- ============================================================================
-- Funções auxiliares e RPCs validadas (search_path fixo, validação server-side)
-- ============================================================================

create or replace function public.get_server_time()
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select now();
$$;

create or replace function private.check_voting_window()
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_cfg jsonb;
  v_mode text;
  v_opens_at timestamptz;
begin
  select value into v_cfg
    from public.app_settings
   where key = 'voting_schedule';

  v_mode := coalesce(v_cfg->>'mode', 'scheduled');
  v_opens_at := coalesce((v_cfg->>'opensAt')::timestamptz, '2026-12-24T19:30:00-03:00'::timestamptz);

  if v_mode = 'open' then
    return jsonb_build_object('open', true, 'status', 'open', 'opensAt', v_opens_at);
  end if;

  if v_mode = 'closed' then
    return jsonb_build_object('open', false, 'status', 'voting_closed', 'opensAt', v_opens_at);
  end if;

  if now() >= v_opens_at then
    return jsonb_build_object('open', true, 'status', 'open', 'opensAt', v_opens_at);
  end if;

  return jsonb_build_object('open', false, 'status', 'voting_not_open', 'opensAt', v_opens_at);
end;
$$;

create or replace function public.claim_voter_session(
  p_voter_id text,
  p_device_token text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session record;
  v_votes jsonb;
  v_window jsonb;
begin
  if coalesce(trim(p_voter_id), '') = '' or coalesce(trim(p_device_token), '') = '' then
    return jsonb_build_object('ok', false, 'status', 'invalid_input');
  end if;

  v_window := private.check_voting_window();
  if not coalesce((v_window->>'open')::boolean, false) then
    return jsonb_build_object(
      'ok', false,
      'status', v_window->>'status',
      'opensAt', v_window->>'opensAt'
    );
  end if;

  select voter_id, device_token, completed_at
    into v_session
    from public.voter_sessions
   where voter_id = p_voter_id;

  if not found then
    insert into public.voter_sessions (voter_id, device_token, updated_at)
    values (p_voter_id, p_device_token, now());

    insert into public.voter_progress (voter_id, votes_count, completed, updated_at)
    values (
      p_voter_id,
      (select count(*)::int from public.votes where voter_id = p_voter_id),
      false,
      now()
    )
    on conflict (voter_id) do update
      set updated_at = now();

    select coalesce(jsonb_object_agg(category_id, nominee_id), '{}'::jsonb)
      into v_votes
      from public.votes
     where voter_id = p_voter_id;

    return jsonb_build_object(
      'ok', true,
      'status', 'claimed',
      'completed', false,
      'votes', v_votes
    );
  end if;

  if v_session.device_token <> p_device_token then
    return jsonb_build_object(
      'ok', false,
      'status', 'locked_other_device',
      'completed', (v_session.completed_at is not null)
    );
  end if;

  select coalesce(jsonb_object_agg(category_id, nominee_id), '{}'::jsonb)
    into v_votes
    from public.votes
   where voter_id = p_voter_id;

  return jsonb_build_object(
    'ok', true,
    'status', 'resumed',
    'completed', (v_session.completed_at is not null),
    'votes', v_votes
  );
end;
$$;

create or replace function public.cast_vote(
  p_voter_id text,
  p_device_token text,
  p_category_id text,
  p_nominee_id text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session record;
  v_couples jsonb;
  v_couple jsonb;
  v_count integer;
  v_window jsonb;
begin
  if coalesce(trim(p_voter_id), '') = ''
     or coalesce(trim(p_device_token), '') = ''
     or coalesce(trim(p_category_id), '') = ''
     or coalesce(trim(p_nominee_id), '') = '' then
    return jsonb_build_object('ok', false, 'error', 'invalid_input');
  end if;

  v_window := private.check_voting_window();
  if not coalesce((v_window->>'open')::boolean, false) then
    return jsonb_build_object('ok', false, 'error', v_window->>'status');
  end if;

  if p_voter_id = p_nominee_id then
    return jsonb_build_object('ok', false, 'error', 'self_vote_blocked');
  end if;

  -- Bloqueia autovoto também na categoria Casal do Ano (casal dinâmico ou cadastrado)
  if p_category_id = 'casal-do-ano' then
    if p_nominee_id like 'couple:%' then
      if split_part(replace(p_nominee_id, 'couple:', ''), '__', 1) = p_voter_id
         or split_part(replace(p_nominee_id, 'couple:', ''), '__', 2) = p_voter_id then
        return jsonb_build_object('ok', false, 'error', 'self_vote_blocked');
      end if;
    else
      select value into v_couples from public.app_settings where key = 'couples';
      if v_couples is not null and jsonb_typeof(v_couples) = 'array' then
        for v_couple in select * from jsonb_array_elements(v_couples) loop
          if v_couple->>'id' = p_nominee_id then
            if (v_couple->'memberIds'->>0 = p_voter_id) or (v_couple->'memberIds'->>1 = p_voter_id) then
              return jsonb_build_object('ok', false, 'error', 'self_vote_blocked');
            end if;
          end if;
        end loop;
      end if;
    end if;
  end if;

  select voter_id, device_token, completed_at
    into v_session
    from public.voter_sessions
   where voter_id = p_voter_id;

  if not found or v_session.device_token <> p_device_token then
    return jsonb_build_object('ok', false, 'error', 'unauthorized_device');
  end if;

  if v_session.completed_at is not null then
    return jsonb_build_object('ok', false, 'error', 'ballot_already_sealed');
  end if;

  insert into public.votes (voter_id, category_id, nominee_id, updated_at)
  values (p_voter_id, p_category_id, p_nominee_id, now())
  on conflict (voter_id, category_id) do update
    set nominee_id = excluded.nominee_id,
        updated_at = now();

  select count(*)::int into v_count
    from public.votes
   where voter_id = p_voter_id;

  insert into public.voter_progress (voter_id, votes_count, completed, updated_at)
  values (p_voter_id, v_count, false, now())
  on conflict (voter_id) do update
    set votes_count = excluded.votes_count,
        updated_at = now();

  return jsonb_build_object('ok', true, 'votes_count', v_count);
end;
$$;

create or replace function public.complete_voter_ballot(
  p_voter_id text,
  p_device_token text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session record;
  v_count integer;
  v_window jsonb;
begin
  v_window := private.check_voting_window();
  if not coalesce((v_window->>'open')::boolean, false) then
    return jsonb_build_object('ok', false, 'error', v_window->>'status');
  end if;

  select voter_id, device_token, completed_at
    into v_session
    from public.voter_sessions
   where voter_id = p_voter_id;

  if not found or v_session.device_token <> p_device_token then
    return jsonb_build_object('ok', false, 'error', 'unauthorized_device');
  end if;

  update public.voter_sessions
     set completed_at = coalesce(completed_at, now()),
         updated_at = now()
   where voter_id = p_voter_id;

  select count(*)::int into v_count
    from public.votes
   where voter_id = p_voter_id;

  insert into public.voter_progress (voter_id, votes_count, completed, completed_at, updated_at)
  values (p_voter_id, v_count, true, now(), now())
  on conflict (voter_id) do update
    set votes_count = excluded.votes_count,
        completed = true,
        completed_at = coalesce(public.voter_progress.completed_at, now()),
        updated_at = now();

  return jsonb_build_object('ok', true, 'votes_count', v_count);
end;
$$;

create or replace function public.organizer_verify_pin(p_pin text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pin text;
begin
  select value into v_pin
    from private.organizer_secrets
   where key = 'organizer_pin';

  return v_pin is not null and p_pin = v_pin;
end;
$$;

create or replace function public.organizer_get_results(p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ok boolean;
  v_tally jsonb;
  v_total_votes integer;
begin
  select public.organizer_verify_pin(p_pin) into v_ok;
  if not v_ok then
    return jsonb_build_object('ok', false, 'error', 'invalid_pin');
  end if;

  select count(*)::int into v_total_votes from public.votes;

  with grouped as (
    select
      category_id,
      nominee_id,
      count(*)::int as vote_count,
      jsonb_agg(voter_id order by voter_id) as voter_ids
    from public.votes
    group by category_id, nominee_id
  ),
  per_category as (
    select
      category_id,
      jsonb_agg(
        jsonb_build_object(
          'nomineeId', nominee_id,
          'votes', vote_count,
          'voterIds', voter_ids
        )
        order by vote_count desc, nominee_id asc
      ) as nominees
    from grouped
    group by category_id
  )
  select coalesce(jsonb_object_agg(category_id, nominees), '{}'::jsonb)
    into v_tally
    from per_category;

  return jsonb_build_object(
    'ok', true,
    'totalVotes', v_total_votes,
    'tally', v_tally
  );
end;
$$;

create or replace function public.organizer_reset_voter(
  p_pin text,
  p_voter_id text,
  p_clear_votes boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ok boolean;
  v_remaining integer;
begin
  select public.organizer_verify_pin(p_pin) into v_ok;
  if not v_ok then
    return jsonb_build_object('ok', false, 'error', 'invalid_pin');
  end if;

  delete from public.voter_sessions where voter_id = p_voter_id;

  if p_clear_votes then
    delete from public.votes where voter_id = p_voter_id;
    delete from public.voter_progress where voter_id = p_voter_id;
  else
    select count(*)::int into v_remaining
      from public.votes
     where voter_id = p_voter_id;

    insert into public.voter_progress (voter_id, votes_count, completed, completed_at, updated_at)
    values (p_voter_id, v_remaining, false, null, now())
    on conflict (voter_id) do update
      set votes_count = excluded.votes_count,
          completed = false,
          completed_at = null,
          updated_at = now();
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.organizer_reset_all(p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ok boolean;
begin
  select public.organizer_verify_pin(p_pin) into v_ok;
  if not v_ok then
    return jsonb_build_object('ok', false, 'error', 'invalid_pin');
  end if;

  delete from public.votes;
  delete from public.voter_sessions;
  delete from public.voter_progress;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.organizer_save_couples(
  p_pin text,
  p_couples jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ok boolean;
begin
  select public.organizer_verify_pin(p_pin) into v_ok;
  if not v_ok then
    return jsonb_build_object('ok', false, 'error', 'invalid_pin');
  end if;

  if jsonb_typeof(p_couples) <> 'array' then
    return jsonb_build_object('ok', false, 'error', 'invalid_couples');
  end if;

  insert into public.app_settings (key, value, updated_at)
  values ('couples', p_couples, now())
  on conflict (key) do update
    set value = excluded.value,
        updated_at = now();

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.organizer_set_voting_schedule(
  p_pin text,
  p_mode text,
  p_opens_at text default '2026-12-24T19:30:00-03:00'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ok boolean;
  v_payload jsonb;
begin
  select public.organizer_verify_pin(p_pin) into v_ok;
  if not v_ok then
    return jsonb_build_object('ok', false, 'error', 'invalid_pin');
  end if;

  if p_mode not in ('scheduled', 'open', 'closed') then
    return jsonb_build_object('ok', false, 'error', 'invalid_mode');
  end if;

  v_payload := jsonb_build_object(
    'mode', p_mode,
    'opensAt', coalesce(nullif(trim(p_opens_at), ''), '2026-12-24T19:30:00-03:00')
  );

  insert into public.app_settings (key, value, updated_at)
  values ('voting_schedule', v_payload, now())
  on conflict (key) do update
    set value = excluded.value,
        updated_at = now();

  return jsonb_build_object('ok', true, 'schedule', v_payload);
end;
$$;

-- Permissões de execução das RPCs para o app público
grant execute on function public.get_server_time() to anon, authenticated;
grant execute on function public.claim_voter_session(text, text) to anon, authenticated;
grant execute on function public.cast_vote(text, text, text, text) to anon, authenticated;
grant execute on function public.complete_voter_ballot(text, text) to anon, authenticated;
grant execute on function public.organizer_verify_pin(text) to anon, authenticated;
grant execute on function public.organizer_get_results(text) to anon, authenticated;
grant execute on function public.organizer_reset_voter(text, text, boolean) to anon, authenticated;
grant execute on function public.organizer_reset_all(text) to anon, authenticated;
grant execute on function public.organizer_save_couples(text, jsonb) to anon, authenticated;
grant execute on function public.organizer_set_voting_schedule(text, text, text) to anon, authenticated;

-- Habilita Realtime nas tabelas públicas (progresso + casais + horário)
do $$
begin
  if not exists (
    select 1
      from pg_publication_tables
     where pubname = 'supabase_realtime'
       and schemaname = 'public'
       and tablename = 'voter_progress'
  ) then
    alter publication supabase_realtime add table public.voter_progress;
  end if;

  if not exists (
    select 1
      from pg_publication_tables
     where pubname = 'supabase_realtime'
       and schemaname = 'public'
       and tablename = 'app_settings'
  ) then
    alter publication supabase_realtime add table public.app_settings;
  end if;
end;
$$;
