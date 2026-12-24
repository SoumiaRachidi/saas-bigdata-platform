# Plateforme Big Data pour un SaaS multi-tenant

## 1. Presentation du projet

Ce projet academique vise a concevoir une plateforme Big Data distribuee permettant le traitement, le stockage et l'analyse de donnees en batch et en temps reel pour un SaaS multi-tenant.

Le pipeline couvre six parties : infrastructure Docker, traitements batch RDD, DataFrames et Spark SQL, Structured Streaming depuis Kafka, pipeline de production avec Delta Lake, et analyse de graphes avec GraphX et GraphFrames.

## 2. Technologies utilisees

| Technologie | Version |
|---|---|
| Apache Spark | 3.5.3 |
| Scala | 2.12.18 |
| Apache Kafka | 3.7.2 — KRaft |
| Python | 3.11 |
| Hadoop AWS | 3.3.4 |
| MinIO | RELEASE.2024-11-07T00-52-20Z |
| Docker Compose | 5.8.1 |
| Jupyter Notebook | PySpark |
| GraphFrames | 0.8.3-spark3.5-s_2.12 |
| GraphX | Spark 3.5.3 (integre) |
| Delta Lake | 3.2.1 (delta-spark_2.12) |

## 3. Architecture

L'infrastructure repose sur six conteneurs :

- **Kafka** : ingestion des evenements (3 partitions, mode KRaft).
- **Spark Master** : gestion du cluster.
- **Spark Worker 1** : execution distribuee.
- **Spark Worker 2** : execution distribuee.
- **MinIO** : stockage objet compatible S3 (couches Bronze, Silver, Gold).
- **Jupyter** : developpement et analyse PySpark.

Pipeline de donnees :

```
producer.py -> Kafka (topic orders) -> Spark Structured Streaming -> MinIO (Bronze -> Silver -> Gold)
```

Le cluster Spark dispose de deux coeurs et de 4 Gio de memoire declaree par les Workers.

## 4. Demarrage du projet

Depuis la racine du depot :

```bash
docker compose up -d --build
docker compose ps
```

### Interfaces disponibles

| Service | Adresse |
|---|---|
| Spark Master | http://localhost:8080 |
| Jupyter | http://localhost:8888 |
| MinIO Console | http://localhost:9001 |
| Spark Application UI | http://localhost:4040 |

### Creation du topic Kafka

```bash
docker exec kafka /opt/kafka/bin/kafka-topics.sh --create --if-not-exists --topic orders --bootstrap-server kafka:29092 --partitions 3 --replication-factor 1
```

### Generation des donnees

```bash
# Referentiel restaurants
docker exec jupyter python /home/jovyan/scripts/generate_restaurants.py

# Historique batch (50 000 evenements)
docker exec jupyter python /home/jovyan/scripts/producer.py --mode file --n 50000

# Flux temps reel Kafka (20 evenements/seconde)
docker exec jupyter python /home/jovyan/scripts/producer.py --mode kafka --rate 20

# Graphe multi-tenant
docker exec jupyter python /home/jovyan/scripts/generate_graph_data.py
```

Dans MinIO, creer le bucket `lake`, puis deposer les fichiers aux emplacements suivants :

- `bronze/history/orders_history.jsonl`
- `bronze/reference/restaurants.json`
- `bronze/graph/graph_vertices.json`
- `bronze/graph/graph_edges.json`

### Execution des notebooks

Executer les notebooks dans cet ordre. Arreter chaque session Spark avant de demarrer la suivante.

| Notebook | Partie | Description |
|---|---|---|
| `01_cluster_validation.ipynb` | Partie 1 | Validation du cluster Spark |
| `02_rdd_batch.ipynb` | Partie 2 | Traitements batch avec RDD |
| `03_dataframe_sql.ipynb` | Partie 3 | DataFrames, Spark SQL et UDF |
| `04_structured_streaming.ipynb` | Partie 4 | Streaming depuis Kafka |
| `05_silver_pipeline.ipynb` | Partie 5 | Pipeline Silver avec distance_band |
| `06_streaming_windows.ipynb` | Partie 5 | Fenetres tumbling, sliding et session |
| `07_gold_delta_lake.ipynb` | Partie 5 | Gold Delta Lake et checkpoints |
| `08_graphframes_analysis.ipynb` | Partie 6 | GraphFrames, comparaison et visualisation |

### Execution de GraphX (Scala)

Le script GraphX s'execute sur le conteneur spark-master :

```bash
docker cp scripts/graphx_analysis.scala spark-master:/tmp/graphx_analysis.scala

docker exec spark-master /opt/spark/bin/spark-shell \
  --master "spark://spark-master:7077" \
  --packages "org.apache.hadoop:hadoop-aws:3.3.4,com.amazonaws:aws-java-sdk-bundle:1.12.262" \
  --conf "spark.executor.memory=1g" \
  --conf "spark.executor.cores=1" \
  --conf "spark.cores.max=2" \
  --conf "spark.driver.memory=1g" \
  --conf "spark.hadoop.fs.s3a.endpoint=http://minio:9000" \
  --conf "spark.hadoop.fs.s3a.access.key=minioadmin" \
  --conf "spark.hadoop.fs.s3a.secret.key=minioadmin123" \
  --conf "spark.hadoop.fs.s3a.path.style.access=true" \
  --conf "spark.hadoop.fs.s3a.connection.ssl.enabled=false" \
  --conf "spark.hadoop.fs.s3a.impl=org.apache.hadoop.fs.s3a.S3AFileSystem" \
  -i /tmp/graphx_analysis.scala
```

## 5. Organisation du depot

```text
saas-bigdata-platform/
├── config/
│   └── Dockerfile.minio
├── data/
│   ├── graph_vertices.json
│   ├── graph_edges.json
│   ├── orders_history.jsonl
│   └── restaurants.json
├── docs/
│   ├── Captures/
│   └── Projet_SaaS_MultiTenant_GraphX_GraphFrames_Sans_Professeur.pdf
├── notebooks/
│   ├── 01_cluster_validation.ipynb
│   ├── 02_rdd_batch.ipynb
│   ├── 03_dataframe_sql.ipynb
│   ├── 04_structured_streaming.ipynb
│   ├── 05_silver_pipeline.ipynb
│   ├── 06_streaming_windows.ipynb
│   ├── 07_gold_delta_lake.ipynb
│   └── 08_graphframes_analysis.ipynb
├── results/
├── scripts/
│   ├── generate_graph_data.py
│   ├── generate_restaurants.py
│   ├── graphx_analysis.scala
│   └── producer.py
├── .gitignore
├── docker-compose.yml
└── README.md
```

## 6. Organisation du Data Lake

```text
lake/
├── bronze/
│   ├── orders_raw/              (JSON bruts depuis Kafka)
│   ├── history/                 (historique batch)
│   ├── reference/               (restaurants.json)
│   └── graph/                   (sommets et aretes JSON)
├── silver/
│   ├── orders_clean/            (Parquet nettoye, partitionne par city/date)
│   └── graphx_input/            (Parquet pour GraphX : vertices, edges, degrees)
├── gold/
│   ├── kpi_city_10min/          (Delta Lake : KPI par ville)
│   ├── graph_analysis/          (indicateurs, motifs, anomalies par tenant)
│   └── graphx_results/          (degrees, connected_components, pagerank)
└── checkpoints/                 (checkpoints Structured Streaming)
```

## 7. Resultats du Jalon 1

| Indicateur | Resultat |
|---|---:|
| Workers Spark actifs | 2 |
| Partitions Kafka | 3 |
| Evenements historiques | 50 000 |
| Restaurants | 200 |
| Evenements DELIVERED avant deduplication | 15 539 |
| Chiffre d'affaires avant deduplication | 4 124 213,30 MAD |
| Doublons supprimes | 1 025 |
| Evenements Silver | 48 975 |
| Partitions Silver par ville | 8 |

### Comparaison des performances (Jalon 1)

| API | Temps median |
|---|---:|
| RDD | 1,4226 s |
| DataFrame | 0,7573 s |
| Spark SQL | 0,8039 s |

## 8. Resultats du Jalon 2

### Structured Streaming (Partie 4)

Ingestion temps reel depuis Kafka avec watermark de 10 minutes, sink Bronze JSON et agrégations par ville et statut.

### Pipeline de production (Partie 5)

- Deduplication sur (`order_id`, `status`) avec `dropDuplicatesWithinWatermark` et un watermark de 10 minutes.
- Enrichissement avec jointure stream-static (restaurants) et colonne `distance_band`.
- Silver : Parquet partitionne par ville et date.
- Fenetres : tumbling (10 min), sliding (10 min / 5 min avec taux d'annulation), session (5 min par courier_id).
- Gold : Delta Lake avec KPI agreges.

### Analyse de graphes (Partie 6)

| Indicateur | Resultat |
|---|---:|
| Tenants | 5 |
| Sommets (users + roles + resources) | 750 |
| Aretes (HAS_ROLE + CAN_ACCESS) | 1 464 |
| Aretes inter-tenant exclues | 1 |
| Motifs utilisateur -> role -> ressource | 9 105 |
| Sommets isoles | 11 |
| Utilisateurs sur-privilegies (>3 roles) | 1 |
| Ressources fortement exposees (inDegree >= 5) | 6 |
| Composantes connexes (GraphX) | 16 |
| Composantes inter-tenant | 0 |

### Comparaison GraphX vs GraphFrames

Les degres calcules par GraphX (Scala/RDD) et GraphFrames (PySpark/DataFrames) sont identiques sur les 750 sommets. Les deux frameworks produisent les memes resultats analytiques. La difference reside dans l'API : GraphX opere sur des RDD avec des VertexId numeriques, GraphFrames accepte des identifiants String et s'integre directement avec Spark SQL.

## 9. Etat d'avancement

- [x] Partie 1 : infrastructure distribuee.
- [x] Partie 2 : traitements batch avec RDD.
- [x] Partie 3 : DataFrames et Spark SQL.
- [x] Partie 4 : Structured Streaming.
- [x] Partie 5 : pipeline analytique et Delta Lake.
- [x] Partie 6 : GraphX et GraphFrames.

## 10. Securite et limites

L'environnement est destine au developpement academique local. Les identifiants de demonstration doivent etre remplaces avant tout deploiement externe.

## 11. Arret de l'infrastructure

```bash
docker compose down
```

Les volumes persistants sont conserves. Ne pas utiliser l'option `-v` sauf si la suppression des donnees est volontaire.
