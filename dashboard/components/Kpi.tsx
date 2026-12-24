export function Kpi({ nom, valeur, detail }: { nom: string; valeur: string; detail?: string }) {
  return (
    <div className="carte kpi">
      <span>{nom}</span>
      <strong>{valeur}</strong>
      {detail && <small>{detail}</small>}
    </div>
  );
}
