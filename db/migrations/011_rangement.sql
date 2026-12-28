-- Un objet peut être rangé dans un meuble : son emplacement cite le meuble, dans « donnees ».
alter table objets drop constraint if exists objets_lieu_check;
alter table objets add constraint objets_lieu_check check (lieu in ('monde', 'main', 'module', 'consigne', 'installe', 'meuble'));
