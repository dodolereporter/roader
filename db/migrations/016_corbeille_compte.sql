-- Tant que le compte existe, la partie jetée est à lui seul : ses anciennes connexions n'y touchent plus. `liens` ne se remplit qu'à la fin du compte.
-- Pas de clé étrangère : une version d'avant, qui ignore cette colonne, doit pouvoir supprimer un compte.
alter table corbeille add column compte text;
-- Compte sans aucune connexion : sa session est sa dernière clé, elle ne finit pas (1er janvier 2100). Écrit ici pour qu'une version d'avant, qui efface ces comptes à la fin de leur session, les garde aussi.
update sessions_compte set expire_le = 4102444800000 where compte not in (select compte from identites);
