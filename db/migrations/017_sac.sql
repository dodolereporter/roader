-- Objets portés sur soi : dans une poche ou, pour le sac, sur le dos.
alter table objets drop constraint if exists objets_lieu_check;
alter table objets add constraint objets_lieu_check check (lieu in ('monde', 'main', 'module', 'consigne', 'installe', 'meuble', 'poche', 'dos'));
