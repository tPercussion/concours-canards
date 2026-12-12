-- Concours de Canards — base de votes
-- Les tables sont fermées (aucun accès direct) : tout passe par 3 fonctions.

create table public.reglages (
  id          boolean primary key default true check (id),
  date_limite timestamptz not null,
  date_resultats timestamptz not null,  -- le classement devient public à cette heure
  nb_dessins  int not null,
  code_jury   text not null
);

create table public.votes (
  votant  uuid primary key,          -- identifiant anonyme tiré au hasard sur l'appareil
  top1    int,
  top2    int,
  top3    int,
  cree_le timestamptz not null default now()
);

alter table public.reglages enable row level security;
alter table public.votes    enable row level security;

-- À ADAPTER : date limite, nombre de dessins, code secret du jury
insert into public.reglages (date_limite, date_resultats, nb_dessins, code_jury)
values ('2026-12-17 18:00:00+01', '2026-12-17 20:00:00+01', 18, 'A-CHANGER');

-- État du concours (public)
create function public.etat() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'date_limite', r.date_limite,
    'date_resultats', r.date_resultats,
    'clos', now() > r.date_limite,
    'nb_votants', (select count(*) from public.votes))
  from public.reglages r;
$$;

-- Enregistrer un vote (une seule fois par votant, avant la date limite)
create function public.voter(p_votant uuid, p_top1 int, p_top2 int, p_top3 int) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.reglages;
begin
  select * into r from public.reglages;
  if now() > r.date_limite then raise exception 'CLOS'; end if;
  if p_top1 is null and p_top2 is null and p_top3 is null then raise exception 'VIDE'; end if;
  if exists (select 1 from unnest(array[p_top1, p_top2, p_top3]) x
             where x is not null and (x < 1 or x > r.nb_dessins)) then
    raise exception 'INVALIDE';
  end if;
  if p_top1 = p_top2 or p_top1 = p_top3 or p_top2 = p_top3 then raise exception 'DOUBLON'; end if;
  if exists (select 1 from public.votes where votant = p_votant) then raise exception 'DEJA_VOTE'; end if;
  insert into public.votes (votant, top1, top2, top3) values (p_votant, p_top1, p_top2, p_top3);
end;
$$;

-- Résultats : visibles par tous à partir de date_resultats, avant uniquement avec le code
create function public.resultats(p_code text default null)
returns table (dessin int, canards int, top1 int, top2 int, top3 int)
language plpgsql stable security definer set search_path = '' as $$
declare r public.reglages;
begin
  select * into r from public.reglages;
  if not (now() > r.date_resultats or coalesce(p_code, '') = r.code_jury) then
    raise exception 'FERME';
  end if;
  return query
    select v.d, sum(v.pts)::int,
           (count(*) filter (where v.pts = 3))::int,
           (count(*) filter (where v.pts = 2))::int,
           (count(*) filter (where v.pts = 1))::int
    from (select t.top1 as d, 3 as pts from public.votes t where t.top1 is not null
          union all select t.top2, 2 from public.votes t where t.top2 is not null
          union all select t.top3, 1 from public.votes t where t.top3 is not null) v
    group by v.d;
end;
$$;

revoke all on function public.etat(), public.voter(uuid, int, int, int), public.resultats(text) from public;
grant execute on function public.etat(), public.voter(uuid, int, int, int), public.resultats(text) to anon, authenticated;
