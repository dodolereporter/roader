-- Objets rangés dans la boîte à gants ou le coffre d'un véhicule.
alter table objets drop constraint if exists objets_lieu_check;
alter table objets add constraint objets_lieu_check check (lieu in ('monde', 'main', 'module', 'consigne', 'installe', 'meuble', 'poche', 'dos', 'casier'));
alter table objets drop constraint if exists module_coherent;
-- Une version d'avant, remise un moment en place, réécrit un objet de coffre sans noter son véhicule ici : à accepter, sinon elle ne pourrait plus rien enregistrer. Sa vraie place est dans « donnees ».
alter table objets add constraint module_coherent check (lieu = 'casier' or (lieu = 'module') = (module is not null));
