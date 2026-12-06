-- Foto's: soort (gebakken / rauw / leeg = gewone foto) en de webversies die bij het opladen gemaakt zijn.
-- varianten: JSON {"breed":1600,"jpg":[400,800],"webp":[400,800,1600]}; leeg = alleen het originele bestand.
ALTER TABLE fotos ADD COLUMN soort TEXT NOT NULL DEFAULT '' CHECK (soort IN ('', 'gebakken', 'rauw'));
ALTER TABLE fotos ADD COLUMN varianten TEXT NOT NULL DEFAULT '';
