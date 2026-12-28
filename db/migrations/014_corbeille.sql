-- Une partie effacée quitte le monde tout de suite, son nom avec elle, mais ses données attendent ici 30 jours : le temps de changer d'avis.
create table corbeille (
  joueur   text primary key references joueurs (id) deferrable initially deferred,
  le       bigint not null,
  cle      text,                                  -- SHA-256 du jeton de navigateur qui l'ouvrait ; null si seul son compte l'ouvrait
  liens    jsonb not null,                        -- connexions qui peuvent la rendre : HMAC avec le secret du serveur, jamais le numéro
  rendue   boolean not null default false,        -- déjà revenue au monde, ses messages pas encore : fini au prochain démarrage
  donnees  jsonb not null
);
-- Connexion disparue sans le vouloir (compte Apple supprimé) : HMAC et date, gardés 30 jours au plus.
alter table comptes add column perdus jsonb not null default '[]';
