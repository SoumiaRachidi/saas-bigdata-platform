"use client";

export default function Erreur() {
  return (
    <section className="carte">
      <h1>Données indisponibles</h1>
      <p>Vérifie que le conteneur minio est démarré et que les résultats Gold existent.</p>
      <button onClick={() => location.reload()}>Réessayer</button>
    </section>
  );
}
