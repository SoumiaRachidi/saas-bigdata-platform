import { DuckDBInstance } from "@duckdb/node-api";

const MINIO = process.env.MINIO_ENDPOINT ?? "127.0.0.1:9000";

// Ouvre DuckDB et lui donne l'acces a MinIO
async function ouvrir() {
  const instance = await DuckDBInstance.create(":memory:");
  const connexion = await instance.connect();

  await connexion.run("INSTALL httpfs; LOAD httpfs; INSTALL delta; LOAD delta;");
  await connexion.run(`
    CREATE SECRET (
      TYPE s3,
      KEY_ID '${process.env.MINIO_ROOT_USER}',
      SECRET '${process.env.MINIO_ROOT_PASSWORD}',
      ENDPOINT '${MINIO}',
      URL_STYLE 'path',
      USE_SSL false,
      REGION 'us-east-1'
    )
  `);
  return instance;
}

let instance: ReturnType<typeof ouvrir> | undefined;

// Execute une requete SQL sur le Data Lake. Les valeurs ($1, $2) sont passees a part.
export async function sql<T>(requete: string, valeurs: string[] = []) {
  // Verifie que MinIO repond, sinon DuckDB insiste pendant 25 secondes
  await fetch(`http://${MINIO}/minio/health/live`, { cache: "no-store", signal: AbortSignal.timeout(3000) });

  // Si l'ouverture echoue, on reessaie a la prochaine requete
  instance ??= ouvrir().catch((erreur) => {
    instance = undefined;
    throw erreur;
  });

  const connexion = await (await instance).connect();
  try {
    const resultat = await connexion.runAndReadAll(requete, valeurs);
    return resultat.getRowObjectsJson() as T[];
  } finally {
    connexion.closeSync();
  }
}
