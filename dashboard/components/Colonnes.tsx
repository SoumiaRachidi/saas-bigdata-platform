type Colonne = { nom: string; valeur: number };

// Arrondit le haut de l'axe : 1, 2, 3, 5 ou 10 fois une puissance de 10
function plafond(max: number) {
  const puissance = 10 ** Math.floor(Math.log10(max || 1));
  return ([1, 2, 3, 5, 10].find((n) => n * puissance >= max) ?? 10) * puissance;
}

// Colonnes verticales : suivre une valeur dans le temps
export function Colonnes({ donnees, format }: { donnees: Colonne[]; format: (n: number) => string }) {
  const haut = plafond(Math.max(...donnees.map((d) => d.valeur), 0));
  const pas = Math.ceil(donnees.length / 8);

  return (
    <div className="colonnes">
      <div className="axe">
        <span>{format(haut)}</span>
        <span>{format(haut / 2)}</span>
        <span>0</span>
      </div>
      <div className="trace">
        {donnees.map((d, i) => {
          const position = ((i + 0.5) / donnees.length) * 100;
          return (
            <div key={d.nom} className="colonne" tabIndex={0} aria-label={`${d.nom} : ${format(d.valeur)}`}>
              <i style={{ height: `${(d.valeur / haut) * 100}%` }} />
              <span className="bulle" style={{ transform: `translateX(-${position}%)` }}>
                {d.nom} <b>{format(d.valeur)}</b>
              </span>
              {i % pas === 0 && <small>{d.nom}</small>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
