import { Barres } from "@/components/Barres";
import { Filtre } from "@/components/Filtre";
import { Kpi } from "@/components/Kpi";
import { lireAnomalies, lireIsolation, lireRoles, lireTenants } from "@/lib/acces";
import { entier, score } from "@/lib/format";

export default async function Acces({ searchParams }: { searchParams: Promise<{ tenant?: string }> }) {
  const [tenants, anomalies, isolation] = await Promise.all([
    lireTenants(),
    lireAnomalies(),
    lireIsolation(),
  ]);

  if (!tenants.length) return <p>Aucun résultat de graphe. Lance GraphX puis le notebook 08.</p>;

  const demande = (await searchParams).tenant;
  const tenant = tenants.find((t) => t.tenant === demande)?.tenant ?? tenants[0].tenant;
  const roles = await lireRoles(tenant);

  const somme = (cle: "utilisateurs" | "chemins") => tenants.reduce((total, t) => total + t[cle], 0);

  return (
    <>
      <h1>Accès</h1>
      <p className="note">Graphe utilisateur → rôle → ressource, analysé avec GraphFrames et GraphX</p>

      <section className="kpis">
        <Kpi nom="Tenants" valeur={entier(tenants.length)} />
        <Kpi nom="Utilisateurs" valeur={entier(somme("utilisateurs"))} />
        <Kpi nom="Chemins d’accès" valeur={entier(somme("chemins"))} />
        <Kpi
          nom="Groupes mélangeant des tenants"
          valeur={entier(isolation.restantes)}
          detail={`Liens inter-tenants exclus avant : ${entier(isolation.brutes)}`}
        />
      </section>

      <section className="carte">
        <h2>Rôles les plus centraux (PageRank)</h2>
        <Filtre
          titre="Tenant"
          choix={tenants.map((t) => ({
            nom: t.tenant,
            lien: `/acces?tenant=${t.tenant}`,
            actif: t.tenant === tenant,
          }))}
        />
        <Barres donnees={roles} format={score} />
        <p className="note">Un score élevé indique un rôle central dans la structure, pas une fraude.</p>
      </section>

      <section className="carte">
        <h2>Accès inhabituels</h2>
        <div className="tableau">
          <table>
            <thead>
              <tr><th>Alerte</th><th>Élément</th><th>Tenant</th><th>Liens</th></tr>
            </thead>
            <tbody>
              {anomalies.map((a) => (
                <tr key={a.id}>
                  <td>{a.type === "user" ? "⚠ Trop de rôles" : "Ressource très exposée"}</td>
                  <td>{a.nom}</td>
                  <td>{a.tenant}</td>
                  <td>{entier(a.liens)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">Seuils : plus de 3 rôles par utilisateur, au moins 5 rôles par ressource.</p>
      </section>

      <section className="carte">
        <h2>Détail par tenant</h2>
        <div className="tableau">
          <table>
            <thead>
              <tr>
                <th>Tenant</th><th>Utilisateurs</th><th>Rôles</th><th>Ressources</th>
                <th>Isolées</th><th>Composantes</th><th>Chemins</th>
              </tr>
            </thead>
            <tbody>
              {tenants.map((t) => (
                <tr key={t.tenant}>
                  <td>{t.tenant}</td><td>{entier(t.utilisateurs)}</td><td>{entier(t.roles)}</td>
                  <td>{entier(t.ressources)}</td><td>{entier(t.isolees)}</td>
                  <td>{entier(t.composantes)}</td><td>{entier(t.chemins)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
