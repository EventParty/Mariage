-- =====================================================================
-- Dépanéo — après la visio : « Votre problème est-il réglé ? » et « Signaler un problème »
-- Pas de contestation automatique : l'artisan est payé normalement. Un signalement arrive chez
-- l'administrateur (Alex), qui décide au cas par cas : clore ou rembourser le client.
-- Signalement possible pendant 7 jours après la fin de la dernière visio.
-- À exécuter APRÈS les scripts précédents (SQL Editor > New query > Run).
-- =====================================================================

-- ---------- Confirmation du client ----------------------------------
alter table public.requests
  add column if not exists client_resolved boolean,
  add column if not exists client_resolved_at timestamptz;

-- Le client répond « réglé » ou « pas tout à fait » (modifiable, date fixée par le serveur).
create or replace function public.confirm_resolution(rid uuid, resolved boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform set_config('allofix.trusted', 'on', true);
  update public.requests set client_resolved = resolved, client_resolved_at = now()
   where id = rid and client_id = auth.uid() and status in ('terminee', 'devis_demande', 'devis_signe');
  if not found then raise exception 'Demande introuvable ou visio pas encore terminée'; end if;
  perform set_config('allofix.trusted', 'off', true);
end $$;
revoke all on function public.confirm_resolution(uuid, boolean) from public;
grant execute on function public.confirm_resolution(uuid, boolean) to authenticated;

-- ---------- Signalements --------------------------------------------
create table if not exists public.request_issues (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.requests (id) on delete cascade,
  client_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null check (reason in ('non_resolu', 'visio_coupee', 'comportement', 'tarif', 'autre')),
  message text not null check (char_length(message) between 10 and 1000),
  status text not null default 'ouvert' check (status in ('ouvert', 'clos', 'rembourse')),
  resolution_note text,
  handled_at timestamptz,
  handled_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists request_issues_request_idx on public.request_issues (request_id);
create index if not exists request_issues_status_idx on public.request_issues (status, created_at);
-- Un seul signalement ouvert par demande.
create unique index if not exists request_issues_one_open on public.request_issues (request_id) where status = 'ouvert';

alter table public.request_issues enable row level security;

-- Fin de la dernière visio de la demande (null si aucune).
create or replace function public.last_call_end(rid uuid)
returns timestamptz language sql stable security definer set search_path = public as $$
  select max(ended_at) from public.calls where request_id = rid;
$$;

create policy "signalements: le client lit les siens" on public.request_issues for select to authenticated
  using (client_id = auth.uid());
create policy "signalements: l'admin lit tout" on public.request_issues for select to authenticated
  using (public.is_admin());
create policy "signalements: le client signale" on public.request_issues for insert to authenticated
  with check (
    client_id = auth.uid() and status = 'ouvert'
    and resolution_note is null and handled_at is null and handled_by is null
    and exists (
      select 1 from public.requests r
      where r.id = request_id and r.client_id = auth.uid()
        and r.status in ('terminee', 'devis_demande', 'devis_signe')
    )
    and public.last_call_end(request_id) > now() - interval '7 days'
  );
-- Pas de policy update / delete : la décision passe par handle_issue().

-- ---------- Décision de l'administrateur ----------------------------
-- refund = true : la demande passe en « remboursée » et le paiement est marqué remboursé
-- (avec Stripe : déclencher le remboursement réel côté serveur en lisant ce changement).
create or replace function public.handle_issue(iid uuid, refund boolean, note text)
returns void language plpgsql security definer set search_path = public as $$
declare i public.request_issues;
begin
  if not public.is_admin() then raise exception 'Réservé aux administrateurs Dépanéo'; end if;
  if coalesce(trim(note), '') = '' then raise exception 'Indiquez une réponse pour le client'; end if;
  select * into i from public.request_issues where id = iid and status = 'ouvert' for update;
  if i.id is null then raise exception 'Signalement introuvable ou déjà traité'; end if;
  update public.request_issues
     set status = case when refund then 'rembourse' else 'clos' end,
         resolution_note = trim(note), handled_at = now(), handled_by = auth.uid()
   where id = iid;
  if refund then
    perform set_config('allofix.trusted', 'on', true);
    update public.requests set status = 'remboursee' where id = i.request_id;
    update public.payments set status = 'rembourse', refund_reason = 'Signalement : ' || i.reason
     where request_id = i.request_id and status in ('empreinte', 'debite');
    perform set_config('allofix.trusted', 'off', true);
  end if;
end $$;
revoke all on function public.handle_issue(uuid, boolean, text) from public;
grant execute on function public.handle_issue(uuid, boolean, text) to authenticated;
