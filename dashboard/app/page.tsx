import { Barres } from "@/components/Barres";
import { Colonnes } from "@/components/Colonnes";
import { Filtre } from "@/components/Filtre";
import { Kpi } from "@/components/Kpi";
import { lireEvolution, lireJours, lireTotaux, lireVilles } from "@/lib/commandes";
import { entier, jourCourt, mad, pourcent } from "@/lib/format";

export default async function Commandes({ searchParams }: { searchParams: Promise<{ jour?: string }> }) {
  const jours = await lireJours();
  const demande = (await searchParams).jour ?? "";
  const jour = jours.includes(demande) ? demande : "";

  const [totaux, villes, evolution] = await Promise.all([
    lireTotaux(jour),
    lireVilles(jour),
    lireEvolution(jour),
  ]);

  if (!jours.length) return <p>La table Gold est vide. Lance le notebook 07.</p>;

  const ca = totaux.ca ?? 0;

  return (
    <>
      <h1>Commandes</h1>
      <p className="note">Table Gold Delta Lake, fenêtres fermées jusqu’au {totaux.fin} UTC</p>

      <Filtre
        titre="Jour"
        choix={[
          { nom: "Tous", lien: "/", actif: !jour },
          ...jours.map((j) => ({ nom: jourCourt(j), lien: `/?jour=${j}`, actif: j === jour })),
        ]}
      />

      <section className="kpis">
        <Kpi nom="Chiffre d’affaires (MAD)" valeur={entier(ca)} detail="Commandes livrées" />
        <Kpi nom="Commandes créées" valeur={entier(totaux.creees)} />
        <Kpi nom="Commandes livrées" valeur={entier(totaux.livrees)} />
        <Kpi nom="Panier moyen" valeur={totaux.livrees ? mad(ca / totaux.livrees) : "—"} />
        <Kpi
          nom="Annulations"
          valeur={pourcent(totaux.annulees, totaux.creees)}
          detail={`${entier(totaux.annulees)} sur ${entier(totaux.creees)} créées`}
        />
      </section>

      <section className="carte">
        <h2>Chiffre d’affaires {jour ? "par fenêtre de 10 minutes" : "par jour"} (MAD)</h2>
        <Colonnes
          donnees={evolution.map((p) => ({ ...p, nom: jour ? p.nom : jourCourt(p.nom) }))}
          format={entier}
        />
        <p className="note">Seules les périodes avec des commandes sont affichées.</p>
      </section>

      <section className="carte">
        <h2>Chiffre d’affaires par ville (MAD)</h2>
        <Barres
          format={entier}
          donnees={villes.map((v) => ({ ...v, detail: `${entier(v.livrees)} livrées, ${entier(v.annulees)} annulées` }))}
        />
        <details>
          <summary>Voir le tableau</summary>
          <div className="tableau">
            <table>
              <thead>
                <tr><th>Ville</th><th>CA (MAD)</th><th>Livrées</th><th>Annulées</th></tr>
              </thead>
              <tbody>
                {villes.map((v) => (
                  <tr key={v.nom}>
                    <td>{v.nom}</td><td>{entier(v.valeur)}</td><td>{entier(v.livrees)}</td><td>{entier(v.annulees)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>
    </>
  );
}
