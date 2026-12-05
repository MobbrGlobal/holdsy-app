-- Shot lists: per job, ordered, with lens/size/movement, ticked off on the day.
create table if not exists public.shots (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  pos integer not null default 0,
  shoot_day date,
  scene text check (scene is null or length(scene) <= 40),
  shot text check (shot is null or length(shot) <= 20),
  description text not null check (length(trim(description)) between 1 and 500),
  size text check (size is null or length(size) <= 40),
  angle text check (angle is null or length(angle) <= 40),
  movement text check (movement is null or length(movement) <= 40),
  lens text check (lens is null or length(lens) <= 40),
  camera text check (camera is null or length(camera) <= 40),
  fps text check (fps is null or length(fps) <= 20),
  est_mins integer check (est_mins is null or est_mins between 0 and 1440),
  notes text check (notes is null or length(notes) <= 1000),
  done boolean not null default false,
  done_at timestamptz,
  done_by text,
  created_at timestamptz not null default now()
);
create index if not exists shots_job_idx on public.shots (job_id, pos);

-- keep the shot in the job's company; stamp done_at/done_by
create or replace function public.shots_before() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.jobs j where j.id = new.job_id and j.company_id = new.company_id) then
    raise exception 'Shot must belong to a job in the same company';
  end if;
  if new.done and (tg_op = 'INSERT' or not old.done) then
    new.done_at := now();
    if new.done_by is null or (tg_op = 'UPDATE' and new.done_by is not distinct from old.done_by) then
      new.done_by := coalesce((select m.name from public.company_members m where m.company_id = new.company_id and m.user_id = auth.uid() limit 1), new.done_by);
    end if;
  elsif not new.done then
    new.done_at := null; new.done_by := null;
  end if;
  return new;
end $$;
drop trigger if exists shots_before on public.shots;
create trigger shots_before before insert or update on public.shots for each row execute function public.shots_before();

alter table public.shots enable row level security;
drop policy if exists shots_all on public.shots;
create policy shots_all on public.shots for all using (public.is_member(company_id)) with check (public.is_member(company_id));
drop policy if exists shots_active_ins on public.shots;
create policy shots_active_ins on public.shots as restrictive for insert with check (public.company_active(company_id));
drop policy if exists shots_active_upd on public.shots;
create policy shots_active_upd on public.shots as restrictive for update using (public.company_active(company_id));
revoke all on public.shots from anon;
grant select, insert, update, delete on public.shots to authenticated;

-- crew see the day's shots on their call sheet link and can tick them off
create or replace function public.callsheet_shots(p_token uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare x public.call_sheet_recipients%rowtype; s public.call_sheets%rowtype;
begin
  select * into x from public.call_sheet_recipients where token = p_token;
  if not found then return '[]'::jsonb; end if;
  select * into s from public.call_sheets where id = x.sheet_id;
  return coalesce((select jsonb_agg(jsonb_build_object('id', h.id, 'scene', h.scene, 'shot', h.shot, 'description', h.description, 'size', h.size, 'angle', h.angle,
      'movement', h.movement, 'lens', h.lens, 'camera', h.camera, 'fps', h.fps, 'est_mins', h.est_mins, 'notes', h.notes, 'done', h.done, 'done_by', h.done_by) order by h.pos, h.created_at)
    from public.shots h where h.job_id = s.job_id and (h.shoot_day is null or s.shoot_date is null or h.shoot_day = s.shoot_date)), '[]'::jsonb);
end $$;

create or replace function public.callsheet_shot_tick(p_token uuid, p_shot uuid, p_done boolean) returns jsonb language plpgsql security definer set search_path = public as $$
declare x public.call_sheet_recipients%rowtype; s public.call_sheets%rowtype; h public.shots%rowtype; cn text;
begin
  select * into x from public.call_sheet_recipients where token = p_token;
  if not found then return jsonb_build_object('ok', false); end if;
  select * into s from public.call_sheets where id = x.sheet_id;
  -- only crew still booked on the job
  if not exists (select 1 from public.asks a where a.job_id = s.job_id and a.crew_id = x.crew_id and a.status = 'confirmed') then return jsonb_build_object('ok', false); end if;
  select * into h from public.shots where id = p_shot and job_id = s.job_id for update;
  if not found then return jsonb_build_object('ok', false); end if;
  select name into cn from public.crew where id = x.crew_id;
  update public.shots set done = coalesce(p_done, false), done_by = case when coalesce(p_done, false) then cn else null end where id = h.id;
  return jsonb_build_object('ok', true, 'done', coalesce(p_done, false), 'done_by', case when coalesce(p_done, false) then cn end);
end $$;
revoke all on function public.callsheet_shots(uuid) from public;
revoke all on function public.callsheet_shot_tick(uuid, uuid, boolean) from public;
grant execute on function public.callsheet_shots(uuid) to anon, authenticated;
grant execute on function public.callsheet_shot_tick(uuid, uuid, boolean) to anon, authenticated;
