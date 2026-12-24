import Link from "next/link";

type Choix = { nom: string; lien: string; actif: boolean };

export function Filtre({ titre, choix }: { titre: string; choix: Choix[] }) {
  return (
    <nav className="filtre" aria-label={titre}>
      <span>{titre}</span>
      {choix.map((c) => (
        <Link key={c.lien} href={c.lien} aria-current={c.actif ? "true" : undefined}>
          {c.nom}
        </Link>
      ))}
    </nav>
  );
}
