-- Kortingscodes. Victor maakt ze aan in het beheer; de server rekent de korting altijd zelf uit.
-- soort: 'procent' (waarde = 1..100, op de worsten), 'bedrag' (waarde in cent), 'levering' (gratis levering, waarde 0).
CREATE TABLE kortingscodes (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  code          TEXT    NOT NULL UNIQUE,                -- altijd in hoofdletters
  soort         TEXT    NOT NULL CHECK (soort IN ('procent', 'bedrag', 'levering')),
  waarde        INTEGER NOT NULL DEFAULT 0,
  actief        INTEGER NOT NULL DEFAULT 1,
  tot           TEXT    NOT NULL DEFAULT '',            -- laatste geldige dag (JJJJ-MM-DD, Belgische tijd); leeg = geen einde
  max_keer      INTEGER,                                -- leeg = onbeperkt
  per_klant     INTEGER NOT NULL DEFAULT 0,             -- 1 = één keer per e-mailadres
  minimum_cent  INTEGER NOT NULL DEFAULT 0,             -- minimum voor de worsten (zonder levering)
  notitie       TEXT    NOT NULL DEFAULT '',
  aangemaakt    TEXT    NOT NULL DEFAULT (datetime('now'))
);

-- Bij de bestelling: welke code en hoeveel korting op de worsten (gratis levering zit in leverkost_cent = 0).
ALTER TABLE bestellingen ADD COLUMN kortingscode TEXT;
ALTER TABLE bestellingen ADD COLUMN korting_cent INTEGER NOT NULL DEFAULT 0;
CREATE INDEX bestellingen_kortingscode ON bestellingen(kortingscode, status);
