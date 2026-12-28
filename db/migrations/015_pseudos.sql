-- Pseudos quittés ou effacés : gardés un moment avant de redevenir libres. Une empreinte, jamais le nom.
-- `joueur` : qui peut encore le reprendre ; vide quand la partie a été effacée.
create table pseudos_rendus (cle text primary key, joueur text, jusqua bigint not null);
