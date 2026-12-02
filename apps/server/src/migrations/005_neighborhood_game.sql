-- Lenda do bairro: por quais bairros cada corrida passou (preenchido ao terminar a corrida
-- e ao importar bairros novos). A lenda é quem tem mais corridas no bairro nos últimos 90 dias.
CREATE TABLE run_regions (
  run_id    uuid NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
  region_id integer NOT NULL REFERENCES regions(id) ON DELETE CASCADE,
  user_id   uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  run_at    timestamptz NOT NULL,
  PRIMARY KEY (run_id, region_id)
);
CREATE INDEX run_regions_region ON run_regions (region_id, run_at DESC);
CREATE INDEX run_regions_user ON run_regions (user_id, run_at DESC);

-- Bairro da semana: XP extra que a corrida ganhou por correr e conquistar no bairro em destaque.
ALTER TABLE runs ADD COLUMN bonus_xp integer NOT NULL DEFAULT 0;
