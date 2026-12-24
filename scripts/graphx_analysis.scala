// =============================================================
// GraphX Analysis — Spark Shell Script
// SaaS Multi-Tenant Graph: Degrees, Connected Components, PageRank
// =============================================================

import org.apache.spark.graphx._
import org.apache.spark.rdd.RDD
import org.apache.spark.sql.functions._

// --- Configuration MinIO via HadoopConfiguration ---
val hadoopConf = spark.sparkContext.hadoopConfiguration
hadoopConf.set("fs.s3a.endpoint", "http://minio:9000")
hadoopConf.set("fs.s3a.access.key", "minioadmin")
hadoopConf.set("fs.s3a.secret.key", "minioadmin123")
hadoopConf.set("fs.s3a.path.style.access", "true")
hadoopConf.set("fs.s3a.connection.ssl.enabled", "false")
hadoopConf.set("fs.s3a.impl", "org.apache.hadoop.fs.s3a.S3AFileSystem")

println("=== GRAPHX ANALYSIS — DEBUT ===")

// =============================================================
// 15.2 — Charger les donnees et construire le graphe GraphX
// =============================================================

val basePath = "s3a://lake/silver/graphx_input/"

val dfVertices = spark.read.parquet(basePath + "vertices/")
val dfEdges = spark.read.parquet(basePath + "edges/")

println(s"Sommets charges : ${dfVertices.count()}")
println(s"Aretes chargees : ${dfEdges.count()}")

// Construire les RDD pour GraphX
val verticesRDD: RDD[(VertexId, (String, String, String, String))] =
  dfVertices.rdd.map { row =>
    val vertexId = row.getAs[Long]("vertex_id")
    val id = row.getAs[String]("id")
    val tenantId = row.getAs[String]("tenant_id")
    val nodeType = row.getAs[String]("type")
    val name = row.getAs[String]("name")
    (vertexId, (id, tenantId, nodeType, name))
  }

val edgesRDD: RDD[Edge[String]] =
  dfEdges.rdd.map { row =>
    val srcId = row.getAs[Long]("src_id")
    val dstId = row.getAs[Long]("dst_id")
    val relationship = row.getAs[String]("relationship")
    Edge(srcId, dstId, relationship)
  }

val graph = Graph(verticesRDD, edgesRDD)

println(s"\n=== GRAPHE GRAPHX CONSTRUIT ===")
println(s"Sommets : ${graph.vertices.count()}")
println(s"Aretes  : ${graph.edges.count()}")

// =============================================================
// 15.3 — Calcul des degres GraphX
// =============================================================

val inDegreesRDD = graph.inDegrees
val outDegreesRDD = graph.outDegrees
val degreesRDD = graph.degrees
// Mesure du temps de calcul des degres (3 essais)
for (essai <- 1 to 3) {
  val debut = System.nanoTime()
  graph.degrees.count()
  println(s"Temps degres GraphX essai $essai : ${(System.nanoTime() - debut) / 1000000} ms")
}

println(s"\n=== DEGRES GRAPHX ===")
println(s"Sommets avec inDegree  : ${inDegreesRDD.count()}")
println(s"Sommets avec outDegree : ${outDegreesRDD.count()}")
println(s"Sommets avec degree    : ${degreesRDD.count()}")

// Joindre les degres avec les attributs des sommets
val vertexWithDegrees = graph.vertices
  .leftOuterJoin(inDegreesRDD)
  .mapValues { case ((id, tenant, nodeType, name), inDeg) =>
    (id, tenant, nodeType, name, inDeg.getOrElse(0))
  }
  .leftOuterJoin(outDegreesRDD)
  .mapValues { case ((id, tenant, nodeType, name, inDeg), outDeg) =>
    (id, tenant, nodeType, name, inDeg, outDeg.getOrElse(0))
  }
  .leftOuterJoin(degreesRDD)
  .mapValues { case ((id, tenant, nodeType, name, inDeg, outDeg), deg) =>
    (id, tenant, nodeType, name, inDeg, outDeg, deg.getOrElse(0))
  }

// Convertir en DataFrame pour export
import spark.implicits._

val dfGraphXDegrees = vertexWithDegrees.map {
  case (vertexId, (id, tenant, nodeType, name, inDeg, outDeg, deg)) =>
    (vertexId, id, tenant, nodeType, name, inDeg, outDeg, deg)
}.toDF(
  "vertex_id", "id", "tenant_id", "type", "name",
  "inDegree", "outDegree", "degree"
)

println("\n=== TOP 10 DEGRES GRAPHX ===")
dfGraphXDegrees
  .orderBy(desc("degree"))
  .show(10, truncate = false)

// Statistiques par tenant et type
println("=== STATISTIQUES PAR TENANT ET TYPE ===")
dfGraphXDegrees
  .groupBy("tenant_id", "type")
  .agg(
    count("*").alias("nombre_sommets"),
    round(avg("degree"), 2).alias("degre_moyen"),
    min("degree").alias("degre_min"),
    max("degree").alias("degre_max")
  )
  .orderBy("tenant_id", "type")
  .show(20, truncate = false)

// Sommets isoles
val isolated = dfGraphXDegrees.filter(col("degree") === 0)
println(s"Sommets isoles GraphX : ${isolated.count()}")
isolated.show(truncate = false)

// Utilisateurs sur-privilegies (outDegree > 3)
val overPrivileged = dfGraphXDegrees
  .filter(col("type") === "user" && col("outDegree") > 3)
  .orderBy(desc("outDegree"))
println(s"Utilisateurs sur-privilegies : ${overPrivileged.count()}")
overPrivileged.show(truncate = false)

// =============================================================
// 15.4 — Connected Components
// =============================================================

println("\n=== CONNECTED COMPONENTS ===")

// GraphX connected components requiert un checkpoint directory
spark.sparkContext.setCheckpointDir("/tmp/graphx-checkpoints")

val ccGraph = graph.connectedComponents()

val ccVertices = ccGraph.vertices

val dfCC = ccVertices.toDF("vertex_id", "component")

val dfCCWithTenant = dfCC.join(
  dfGraphXDegrees.select("vertex_id", "id", "tenant_id", "type", "name"),
  Seq("vertex_id")
)

val componentStats = dfCCWithTenant
  .groupBy("component")
  .agg(
    count("*").alias("taille"),
    countDistinct("tenant_id").alias("nombre_tenants"),
    collect_set("tenant_id").alias("tenants")
  )
  .orderBy(desc("taille"))

println(s"Nombre de composantes connexes : ${componentStats.count()}")
componentStats.show(20, truncate = false)

// Verifier l'isolation multi-tenant
val crossTenantComponents = componentStats.filter(col("nombre_tenants") > 1)
println(s"Composantes inter-tenant : ${crossTenantComponents.count()}")

if (crossTenantComponents.count() == 0) {
  println("VALIDATION : Isolation multi-tenant respectee — aucune composante ne melange des tenants")
} else {
  println("ALERTE : Des composantes contiennent des noeuds de tenants differents !")
  crossTenantComponents.show(truncate = false)
}

// Composantes par tenant
val ccPerTenant = dfCCWithTenant
  .groupBy("tenant_id")
  .agg(
    countDistinct("component").alias("nombre_composantes"),
    count("*").alias("nombre_sommets")
  )
  .orderBy("tenant_id")

println("=== COMPOSANTES PAR TENANT ===")
ccPerTenant.show(truncate = false)

// =============================================================
// 15.5 — PageRank
// =============================================================

println("\n=== PAGERANK ===")

val tenants = Seq("TENANT-01", "TENANT-02", "TENANT-03", "TENANT-04", "TENANT-05")

// Un PageRank independant par tenant : les scores ne sont comparables qu'au sein d'un meme tenant
val prByTenant = tenants.map { tenant =>
  val tenantGraph = graph.subgraph(vpred = (_, attr) => attr._2 == tenant)
  println(s"$tenant : ${tenantGraph.vertices.count()} sommets, ${tenantGraph.edges.count()} aretes")
  tenantGraph.pageRank(tol = 0.001).vertices.map { case (id, score) => (id, score) }
}

val dfPR = spark.sparkContext.union(prByTenant).toDF("vertex_id", "pagerank")

val dfPRWithAttrs = dfPR.join(
  dfGraphXDegrees.select("vertex_id", "id", "tenant_id", "type", "name"),
  Seq("vertex_id")
)

// Top 5 par tenant
for (tenant <- tenants) {
  println(s"\n=== TOP 5 PAGERANK — $tenant ===")
  dfPRWithAttrs
    .filter(col("tenant_id") === tenant)
    .orderBy(desc("pagerank"))
    .show(5, truncate = false)
}

// Statistiques PageRank par type et tenant
println("\n=== PAGERANK MOYEN PAR TYPE ET TENANT ===")
dfPRWithAttrs
  .groupBy("tenant_id", "type")
  .agg(
    round(avg("pagerank"), 4).alias("pagerank_moyen"),
    round(min("pagerank"), 4).alias("pagerank_min"),
    round(max("pagerank"), 4).alias("pagerank_max")
  )
  .orderBy("tenant_id", "type")
  .show(20, truncate = false)

// =============================================================
// Export des resultats GraphX
// =============================================================

val outputBase = "s3a://lake/gold/graph_analysis/graphx/"

// Export des degres GraphX
dfGraphXDegrees
  .write
  .mode("overwrite")
  .partitionBy("tenant_id")
  .parquet(outputBase + "degrees/")

// Export des composantes connexes
dfCCWithTenant
  .write
  .mode("overwrite")
  .partitionBy("tenant_id")
  .parquet(outputBase + "connected_components/")

// Export du PageRank
dfPRWithAttrs
  .write
  .mode("overwrite")
  .partitionBy("tenant_id")
  .parquet(outputBase + "pagerank/")

println("\n=== EXPORTS GRAPHX TERMINES ===")

// Validation des exports
val degreesExported = spark.read.parquet(outputBase + "degrees/").count()
val ccExported = spark.read.parquet(outputBase + "connected_components/").count()
val prExported = spark.read.parquet(outputBase + "pagerank/").count()

println(s"Degres exportes            : $degreesExported")
println(s"Composantes exportees      : $ccExported")
println(s"PageRank exporte           : $prExported")

println("\n=== GRAPHX ANALYSIS — FIN ===")
