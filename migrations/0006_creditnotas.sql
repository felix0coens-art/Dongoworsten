-- Bestellingen aanpassen in het beheer: pakken terugnemen, leveren wordt afhalen, annuleren.
-- Elke aanpassing met een bedrag krijgt een creditnota met een eigen doorlopende nummering (C2026-0001).
-- Testbestellingen krijgen een aparte reeks (TESTC2026-0001). De oorspronkelijke factuur blijft ongewijzigd.
CREATE TABLE creditnotas (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  nummer           TEXT    NOT NULL UNIQUE,
  reeks            TEXT    NOT NULL CHECK (reeks IN ('C', 'TESTC')),
  jaar             INTEGER NOT NULL,
  volgnr           INTEGER NOT NULL,
  bestelling_id    INTEGER NOT NULL REFERENCES bestellingen(id),
  factuur_id       INTEGER NOT NULL REFERENCES facturen(id),
  soort            TEXT    NOT NULL CHECK (soort IN ('retour', 'afhalen', 'annuleren')),
  datum            TEXT    NOT NULL,                -- YYYY-MM-DD
  b2b              INTEGER NOT NULL DEFAULT 0,
  maatstaf_cent    INTEGER NOT NULL,                -- teruggegeven bedrag zonder btw (positief)
  btw_cent         INTEGER NOT NULL,
  totaal_cent      INTEGER NOT NULL,                -- teruggegeven bedrag incl. btw (positief)
  btw_procent      INTEGER NOT NULL,
  reden            TEXT    NOT NULL DEFAULT '',
  gegevens         TEXT    NOT NULL,                -- JSON: alles wat op de creditnota staat
  terugbetaald_op  TEXT,                            -- leeg = nog terug te storten
  gemaild          INTEGER NOT NULL DEFAULT 0,
  peppol_verstuurd INTEGER NOT NULL DEFAULT 0,
  aangemaakt       TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE (reeks, jaar, volgnr)
);
CREATE INDEX creditnotas_bestelling ON creditnotas(bestelling_id);
CREATE INDEX creditnotas_datum ON creditnotas(reeks, datum);

-- Hoeveel pakken van een regel teruggenomen zijn.
ALTER TABLE bestelregels ADD COLUMN terug INTEGER NOT NULL DEFAULT 0;
-- Wat er al teruggegeven is: voor de worsten (na korting) en of de leverkost al terug is.
ALTER TABLE bestellingen ADD COLUMN worsten_terug_cent INTEGER NOT NULL DEFAULT 0;
ALTER TABLE bestellingen ADD COLUMN leverkost_terug INTEGER NOT NULL DEFAULT 0;
-- Verhoogt bij elke aanpassing, zodat twee aanpassingen tegelijk niet dubbel tellen.
ALTER TABLE bestellingen ADD COLUMN versie INTEGER NOT NULL DEFAULT 0;
