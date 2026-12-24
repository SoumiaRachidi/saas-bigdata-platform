import { sql } from "./lake";

const GOLD = "delta_scan('s3://lake/gold/kpi_city_10min')";
const JOUR = "strftime(make_timestamp(epoch_us(window_start)), '%Y-%m-%d')";
const HEURE = "strftime(make_timestamp(epoch_us(window_start)), '%H:%M')";

// $1 vide = tous les jours
const FILTRE = `WHERE ($1 = '' OR ${JOUR} = $1)`;

export type Totaux = {
  ca: number | null;
  evenements: number;
  creees: number;
  livrees: number;
  annulees: number;
  fin: string | null;
};

export type Point = { nom: string; valeur: number };
export type Ville = Point & { livrees: number; annulees: number };

export async function lireJours() {
  const lignes = await sql<{ jour: string }>(
    `SELECT DISTINCT ${JOUR} AS jour FROM ${GOLD} ORDER BY jour`,
  );
  return lignes.map((l) => l.jour);
}

export async function lireTotaux(jour: string) {
  const [totaux] = await sql<Totaux>(
    `SELECT
       sum(chiffre_affaires_mad)::DOUBLE            AS ca,
       coalesce(sum(nombre_evenements), 0)::DOUBLE  AS evenements,
       coalesce(sum(commandes_creees), 0)::DOUBLE   AS creees,
       coalesce(sum(commandes_livrees), 0)::DOUBLE  AS livrees,
       coalesce(sum(commandes_annulees), 0)::DOUBLE AS annulees,
       strftime(make_timestamp(epoch_us(max(window_end))), '%d/%m/%Y %H:%M') AS fin
     FROM ${GOLD} ${FILTRE}`,
    [jour],
  );
  return totaux;
}

export function lireVilles(jour: string) {
  return sql<Ville>(
    `SELECT
       city AS nom,
       sum(chiffre_affaires_mad)::DOUBLE AS valeur,
       sum(commandes_livrees)::DOUBLE    AS livrees,
       sum(commandes_annulees)::DOUBLE   AS annulees
     FROM ${GOLD} ${FILTRE}
     GROUP BY city ORDER BY valeur DESC`,
    [jour],
  );
}

// Par jour, ou par fenetre de 10 minutes si un jour est choisi
export function lireEvolution(jour: string) {
  return sql<Point>(
    `SELECT ${jour ? HEURE : JOUR} AS nom, sum(chiffre_affaires_mad)::DOUBLE AS valeur
     FROM ${GOLD} ${FILTRE}
     GROUP BY nom ORDER BY nom`,
    [jour],
  );
}
