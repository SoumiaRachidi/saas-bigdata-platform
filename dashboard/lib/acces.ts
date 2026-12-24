import { sql } from "./lake";

const GRAPHE = "s3://lake/gold/graph_analysis";
const parquet = (dossier: string) =>
  `read_parquet('${GRAPHE}/${dossier}/*/*.parquet', hive_partitioning = true)`;
const bronze = (fichier: string) =>
  `read_json('s3://lake/bronze/graph/${fichier}', format = 'newline_delimited')`;

export type Tenant = {
  tenant: string;
  utilisateurs: number;
  roles: number;
  ressources: number;
  isolees: number;
  composantes: number;
  chemins: number;
};

export type Anomalie = {
  id: string;
  nom: string;
  type: "user" | "resource";
  tenant: string;
  liens: number;
};

export function lireTenants() {
  return sql<Tenant>(`
    WITH sommets AS (
      SELECT tenant_id AS tenant,
             count(*) FILTER (type = 'user')     AS utilisateurs,
             count(*) FILTER (type = 'role')     AS roles,
             count(*) FILTER (type = 'resource') AS ressources,
             count(*) FILTER (degree = 0)        AS isolees
      FROM ${parquet("vertex_metrics")} GROUP BY tenant_id
    ), composantes AS (
      SELECT tenant_id AS tenant, count(DISTINCT component) AS composantes
      FROM ${parquet("graphx/connected_components")} GROUP BY tenant_id
    ), chemins AS (
      SELECT tenant_id AS tenant, count(*) AS chemins
      FROM ${parquet("access_paths")} GROUP BY tenant_id
    )
    SELECT tenant, utilisateurs::DOUBLE AS utilisateurs, roles::DOUBLE AS roles,
           ressources::DOUBLE AS ressources, isolees::DOUBLE AS isolees,
           composantes::DOUBLE AS composantes, chemins::DOUBLE AS chemins
    FROM sommets JOIN composantes USING (tenant) JOIN chemins USING (tenant)
    ORDER BY tenant
  `);
}

// PageRank calcule par GraphX, separement pour chaque tenant
export function lireRoles(tenant: string) {
  return sql<{ nom: string; valeur: number }>(
    `SELECT name AS nom, pagerank AS valeur
     FROM ${parquet("graphx/pagerank")}
     WHERE type = 'role' AND tenant_id = $1
     ORDER BY valeur DESC`,
    [tenant],
  );
}

export function lireAnomalies() {
  return sql<Anomalie>(`
    SELECT id, name AS nom, type, tenant_id AS tenant, degree::DOUBLE AS liens
    FROM ${parquet("anomalies")}
    ORDER BY type DESC, liens DESC, id
  `);
}

// brutes : liens entre deux tenants dans les donnees d'origine
// restantes : composantes qui melangent encore plusieurs tenants apres filtrage
export async function lireIsolation() {
  const [resultat] = await sql<{ brutes: number; restantes: number }>(`
    SELECT
      (SELECT count(*)
       FROM ${bronze("graph_edges.json")} a
       JOIN ${bronze("graph_vertices.json")} s ON s.id = a.src
       JOIN ${bronze("graph_vertices.json")} d ON d.id = a.dst
       WHERE s.tenant_id <> d.tenant_id)::DOUBLE AS brutes,
      (SELECT count(*) FROM (
         SELECT component FROM ${parquet("graphx/connected_components")}
         GROUP BY component HAVING count(DISTINCT tenant_id) > 1
       ))::DOUBLE AS restantes
  `);
  return resultat;
}
