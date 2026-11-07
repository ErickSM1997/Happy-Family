-- Repetição de eventos no servidor (lembretes): as mesmas regras de src/features/agenda/recurrence.ts,
-- conferidas pelos mesmos casos (supabase/tests/fixtures/recurrence.json).
--   * diária e semanal contam a partir do início; semanal usa os dias marcados (bit 0 = domingo),
--     ou o dia da semana do início; o intervalo de semanas conta a partir do domingo da semana do início;
--   * mensal e anual sempre a partir do início: dia 31 cai no último dia dos meses mais curtos e
--     29/2 cai em 28/2 nos anos comuns (é o que `date + interval` faz no Postgres);
--   * `p_until` é a última data possível (inclusive).

create function app.occurrence_dates(
  p_start date,
  p_repeat text,
  p_interval int,
  p_weekdays int,
  p_until date,
  p_from date,
  p_to date
) returns setof date
language plpgsql immutable set search_path = '' as $$
declare
  v_last date := case when p_until is not null and p_until < p_to then p_until else p_to end;
  v_interval int := greatest(1, coalesce(p_interval, 1));
  v_mask int;
  v_week0 date;
  v_step int;
  v_k int;
  v_count int := 0;
  d date;
begin
  if v_last < p_from or v_last < p_start then
    return;
  end if;

  if p_repeat = 'none' then
    if p_start >= p_from and p_start <= v_last then
      return next p_start;
    end if;
    return;
  end if;

  if p_repeat = 'daily' then
    v_k := greatest(0, ceil((p_from - p_start)::numeric / v_interval)::int);
    d := p_start + v_k * v_interval;
    while d <= v_last and v_count < 1000 loop
      return next d;
      v_count := v_count + 1;
      d := d + v_interval;
    end loop;
    return;
  end if;

  if p_repeat = 'weekly' then
    v_mask := case when coalesce(p_weekdays, 0) > 0 then p_weekdays else 1 << extract(dow from p_start)::int end;
    v_week0 := p_start - extract(dow from p_start)::int;
    d := greatest(p_start, p_from);
    while d <= v_last and v_count < 1000 loop
      if ((d - v_week0) / 7) % v_interval = 0 and (v_mask & (1 << extract(dow from d)::int)) <> 0 then
        return next d;
        v_count := v_count + 1;
      end if;
      d := d + 1;
    end loop;
    return;
  end if;

  if p_repeat in ('monthly', 'yearly') then
    v_step := case when p_repeat = 'yearly' then 12 * v_interval else v_interval end;
    v_k := greatest(0, (
      (extract(year from p_from)::int - extract(year from p_start)::int) * 12
      + extract(month from p_from)::int - extract(month from p_start)::int
    ) / v_step - 1);
    loop
      d := (p_start + make_interval(months => v_k * v_step))::date;
      exit when d > v_last or v_count >= 1000;
      if d >= p_from then
        return next d;
        v_count := v_count + 1;
      end if;
      v_k := v_k + 1;
    end loop;
  end if;
end $$;

revoke execute on function app.occurrence_dates(date, text, int, int, date, date, date) from public, anon, authenticated;
