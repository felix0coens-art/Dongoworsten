-- Een bestelling naar een andere leverronde verschuiven.
-- ronde_dag = een dag (JJJJ-MM-DD) die in de gekozen ronde valt. Leeg = de dag waarop besteld werd (zoals vroeger).
ALTER TABLE bestellingen ADD COLUMN ronde_dag TEXT;
