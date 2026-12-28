alter table public.player_data
  drop constraint player_data_key_check,
  add constraint player_data_key_check check (key in (
    'dougtato.controls', 'dougtato.music', 'dougtato.sfx', 'dougtato.shake',
    'dougtato.numbers', 'dougtato.reducedEffects', 'dougtato.hero',
    'dougtato.bests.v1', 'dougtato.collection.v1', 'dougtato.checkpoint.v1',
    'dougtato.mobile'
  ));
