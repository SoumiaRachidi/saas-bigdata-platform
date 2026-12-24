type Barre = { nom: string; valeur: number; detail?: string };

// Barres horizontales : comparer des villes ou des roles
export function Barres({ donnees, format }: { donnees: Barre[]; format: (n: number) => string }) {
  const max = Math.max(...donnees.map((d) => d.valeur), 0) || 1;

  return (
    <ul className="barres">
      {donnees.map((d) => (
        <li key={d.nom} title={d.detail}>
          <span>{d.nom}</span>
          <div>
            <i style={{ width: `${(d.valeur / max) * 100}%` }} />
          </div>
          <b>{format(d.valeur)}</b>
        </li>
      ))}
    </ul>
  );
}
