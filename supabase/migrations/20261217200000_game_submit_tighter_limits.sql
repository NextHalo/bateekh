-- Applied to project bqmzvpmnlnpoppbknkcb on 17 Dec 2026.
-- Real play earns about 20-30 points a second at most and games rarely last 10 minutes.
-- Tighter limits (35 points a second, 20 minutes) stop a script from waiting an hour and
-- submitting a huge score to win the month's golden pal.
CREATE OR REPLACE FUNCTION public.game_submit(p_player uuid, p_secret text, p_score integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s timestamptz; secs numeric; m text := public._game_month(); prev int;
begin
  if not public._game_auth(p_player, p_secret) then raise exception 'not_allowed'; end if;
  delete from public.game_sessions where player_id = p_player returning started_at into s;
  if s is null then return jsonb_build_object('ok', false, 'reason', 'no_game'); end if;
  secs := extract(epoch from (now() - s));
  if p_score is null or p_score < 0 or p_score % 10 <> 0 or secs > 1200 or p_score > 35 * secs then
    return jsonb_build_object('ok', false, 'reason', 'rejected');
  end if;
  select score into prev from public.game_scores where player_id = p_player and month = m;
  if prev is null then
    insert into public.game_scores (player_id, month, score) values (p_player, m, p_score);
  elsif p_score > prev then
    update public.game_scores set score = p_score, achieved_at = now() where player_id = p_player and month = m;
  end if;
  return jsonb_build_object('ok', true, 'month', m, 'best', greatest(coalesce(prev, 0), p_score), 'improved', p_score > coalesce(prev, 0));
end $function$;
