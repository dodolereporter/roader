-- Téléphone et CB. La voix ne passe jamais par la base.
-- Conservation : messages 90 jours et 300 par conversation ; photos 30 jours et 60 par joueur ; signalements 180 jours.
create table telephones (
  joueur   text primary key references joueurs (id),
  numero   text not null unique,
  donnees  jsonb not null                          -- contacts, personnes coupées, personnes bloquées
);
create table conversations (
  id       text primary key,
  maj      bigint not null,
  donnees  jsonb not null                          -- nom, membres, dernière lecture de chacun
);
create table photos (
  id       text primary key,
  auteur   text not null references joueurs (id),
  le       bigint not null,
  largeur  integer not null,
  hauteur  integer not null,
  image    bytea not null check (octet_length(image) <= 300000)
);
create index photos_auteur on photos (auteur, le);
create table messages (
  id            text primary key,
  conversation  text not null references conversations (id) on delete cascade,
  auteur        text not null references joueurs (id),
  le            bigint not null,
  donnees       jsonb not null                     -- texte, photo, position, à qui il a été remis
);
create index messages_conversation on messages (conversation, le);
create table postes_cb (
  module   text primary key,
  donnees  jsonb not null
);
create table signalements (
  id       text primary key,
  le       bigint not null,
  auteur   text not null references joueurs (id),
  vise     text not null references joueurs (id),
  raison   text not null,
  donnees  jsonb not null                          -- derniers mots écrits reçus de la personne visée ; jamais de voix
);
