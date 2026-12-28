-- Dernier passage chez le fournisseur : un avis d'Apple plus ancien que lui ne coupe pas une connexion refaite depuis.
alter table identites add column vu_le bigint;
