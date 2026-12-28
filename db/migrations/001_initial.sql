-- ROADER : schéma initial. Une ligne par joueur, module et objet ; chaque sauvegarde est une transaction.
create table joueurs (
  id          text primary key,
  nom         text not null check (char_length(nom) between 1 and 24),
  empreinte   text not null unique,              -- SHA-256 du jeton d'invité, jamais le jeton
  invitation  text not null unique,
  credits     integer not null check (credits >= 0),
  materiaux   integer not null check (materiaux >= 0),
  donnees     jsonb not null,
  cree_le     timestamptz not null default now(),
  vu_le       timestamptz not null default now()
);

create table modules (
  id           text primary key,
  proprietaire text not null references joueurs (id) deferrable initially deferred,
  rev          integer not null,
  attele_a     text,
  donnees      jsonb not null,
  constraint pas_attele_a_soi check (attele_a is distinct from id),
  -- un crochet ne tire qu'une remorque ; vérifié en fin de transaction pour permettre les échanges
  constraint un_seul_attelage unique (attele_a) deferrable initially deferred,
  constraint attele_existe foreign key (attele_a) references modules (id) deferrable initially deferred
);
create index modules_proprietaire on modules (proprietaire);

create table objets (
  id           text primary key,
  proprietaire text references joueurs (id) deferrable initially deferred,
  rev          integer not null,
  lieu         text not null check (lieu in ('monde', 'main', 'module', 'consigne', 'installe')),
  porteur      text,                              -- joueur qui tient l'objet
  module       text references modules (id) deferrable initially deferred,
  donnees      jsonb not null,
  constraint porteur_coherent check ((lieu = 'main') = (porteur is not null)),
  constraint module_coherent check ((lieu = 'module') = (module is not null)),
  constraint une_seule_main unique (porteur) deferrable initially deferred
);
create index objets_proprietaire on objets (proprietaire);
create index objets_module on objets (module);

create table recus (
  id       text primary key,                      -- identifiant de l'échange : une seule exécution possible
  le       bigint not null,
  a        text not null references joueurs (id),
  b        text not null references joueurs (id),
  offres   jsonb not null
);
create index recus_a on recus (a, le);
create index recus_b on recus (b, le);

-- Journal des mouvements : la somme des crédits d'un joueur redonne toujours son solde.
create table mouvements (
  id        text primary key,
  le        bigint not null,
  genre     text not null,
  joueur    text references joueurs (id),
  credits   integer not null default 0,
  materiaux integer not null default 0,
  bien      text,
  de        text,
  vers      text,
  reference text
);
create index mouvements_joueur on mouvements (joueur, le);
create index mouvements_bien on mouvements (bien, le);

create table monde (
  cle    text primary key,
  valeur jsonb not null
);
