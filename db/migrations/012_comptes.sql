-- Comptes facultatifs : retrouver sa partie de partout. Ni nom, ni courriel, ni image du fournisseur.
create table comptes (
  id       text primary key,
  partie   text references joueurs (id) deferrable initially deferred,   -- partie jouée quand on se connecte
  cree_le  bigint not null
);
create table identites (
  fournisseur  text not null,
  sujet        text not null,                     -- SHA-256 du numéro donné par le fournisseur, jamais le numéro
  compte       text not null references comptes (id) on delete cascade deferrable initially deferred,
  lie_le       bigint not null,
  rappel       text,                              -- Apple seulement : jeton chiffré, qui ne sert qu'à prévenir Apple d'une suppression
  primary key (fournisseur, sujet)
);
create index identites_compte on identites (compte);
create table sessions_compte (
  empreinte    text primary key,                  -- SHA-256 du cookie, jamais le cookie
  compte       text not null references comptes (id) on delete cascade deferrable initially deferred,
  fournisseur  text not null,
  cree_le      bigint not null,
  expire_le    bigint not null
);
create index sessions_compte_compte on sessions_compte (compte);
-- Toutes les parties d'un compte, celle qu'on joue et celles qui sont gardées de côté.
create table parties_compte (
  joueur   text primary key references joueurs (id) deferrable initially deferred,
  compte   text not null references comptes (id) on delete cascade deferrable initially deferred,
  ancien   text unique,                           -- empreinte du jeton de navigateur retiré au rattachement : il n'ouvre plus rien
  le       bigint not null
);
create index parties_compte_compte on parties_compte (compte);
