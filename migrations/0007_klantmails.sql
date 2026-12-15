-- Klanten mailen vanuit het beheer, per leverronde: praktische mails en nieuws.
-- Nieuws mag alleen naar klanten die bij het bestellen de kans kregen om het te weigeren (wettelijk: art. XII.13 WER),
-- dus alleen naar bestellingen van na deze wijziging (nieuws = 1) en nooit naar wie zich afgemeld heeft.
ALTER TABLE bestellingen ADD COLUMN nieuws INTEGER NOT NULL DEFAULT 0;

-- Per e-mailadres: een geheime code voor de afmeldlink, en wanneer iemand zich afmeldde.
CREATE TABLE nieuwsadressen (
  email        TEXT PRIMARY KEY,                 -- altijd in kleine letters
  code         TEXT NOT NULL UNIQUE,
  afgemeld_op  TEXT,
  aangemaakt   TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Logboek van verzonden mails.
CREATE TABLE klantmails (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  soort       TEXT    NOT NULL CHECK (soort IN ('praktisch', 'nieuws')),
  ronde       TEXT    NOT NULL DEFAULT '',
  wie         TEXT    NOT NULL CHECK (wie IN ('leveren', 'afhalen', 'allebei')),
  onderwerp   TEXT    NOT NULL,
  tekst       TEXT    NOT NULL,
  ontvangers  INTEGER NOT NULL DEFAULT 0,
  status      TEXT    NOT NULL DEFAULT 'bezig' CHECK (status IN ('bezig', 'verstuurd', 'mislukt')),
  fout        TEXT    NOT NULL DEFAULT '',
  aangemaakt  TEXT    NOT NULL DEFAULT (datetime('now'))
);
