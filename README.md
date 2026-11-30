# Plateforme Big Data pour un SaaS multi-tenant

## 1. Présentation du projet

Ce projet académique vise à concevoir une plateforme Big Data distribuée permettant le traitement, le stockage et l'analyse de données en batch et en temps réel.

Le Jalon 1 porte sur le déploiement de l'infrastructure, les traitements distribués avec les RDD et l'analyse des données avec DataFrames et Spark SQL.

## 2. Technologies utilisées

| Technologie | Version |
|---|---|
| Apache Spark | 3.5.3 |
| Apache Kafka | 3.7.2 — KRaft |
| Python | 3.11 |
| Hadoop AWS | 3.3.4 |
| MinIO | RELEASE.2024-11-07T00-52-20Z |
| Docker Compose | 5.8.1 |
| Jupyter Notebook | PySpark |

## 3. Architecture

L'infrastructure repose sur six conteneurs :

- Kafka : ingestion des événements.
- Spark Master : gestion du cluster.
- Spark Worker 1 : exécution distribuée.
- Spark Worker 2 : exécution distribuée.
- MinIO : stockage objet compatible S3.
- Jupyter : développement et analyse PySpark.

Le cluster Spark dispose de deux cœurs et de 4 Gio de mémoire déclarée par les Workers.

## 4. Démarrage du projet

Depuis la racine du dépôt :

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

L'interface Spark Application UI est disponible pendant l'exécution d'une session Spark.

### Création du topic Kafka

```bash
docker exec kafka /opt/kafka/bin/kafka-topics.sh --create --if-not-exists --topic orders --bootstrap-server kafka:29092 --partitions 3 --replication-factor 1
```

### Génération des données

```bash
docker exec jupyter python /home/jovyan/scripts/generate_restaurants.py

docker exec jupyter python /home/jovyan/scripts/producer.py --mode file --n 50000
```

Les données sont synthétiques et reproductibles. Les scripts ont été développés pour répondre aux spécifications du projet.

Dans MinIO, créer le bucket `lake`, puis déposer les fichiers aux emplacements suivants :

- `bronze/history/orders_history.jsonl`
- `bronze/reference/restaurants.json`

Le fichier `restaurants.json` utilise le format JSON Lines.

### Exécution des notebooks

Exécuter les notebooks dans cet ordre :

1. `01_cluster_validation.ipynb`
2. `02_rdd_batch.ipynb`
3. `03_dataframe_sql.ipynb`

Arrêter chaque session Spark avant de démarrer la suivante.

## 5. Organisation du dépôt

```text
saas-bigdata-platform/
├── config/
├── data/
├── docs/
│   └── Captures/
├── notebooks/
├── results/
├── scripts/
├── src/
├── .gitignore
├── docker-compose.yml
└── README.md
```

## 6. Résultats du Jalon 1

| Indicateur | Résultat |
|---|---:|
| Workers Spark actifs | 2 |
| Partitions Kafka | 3 |
| Événements historiques | 50 000 |
| Restaurants | 200 |
| Événements DELIVERED avant déduplication | 15 539 |
| Chiffre d'affaires avant déduplication | 4 124 213,30 MAD |
| Doublons supprimés | 1 025 |
| Événements Silver | 48 975 |
| Doublons restants dans Silver | 0 |
| Partitions Silver par ville | 8 |

### Comparaison des performances

Temps médians obtenus sur trois exécutions du calcul du chiffre d'affaires par ville :

| API | Temps médian |
|---|---:|
| RDD | 1,4226 s |
| DataFrame | 0,7573 s |
| Spark SQL | 0,8039 s |

Ces résultats sont propres à notre environnement expérimental et ne constituent pas une mesure universelle des performances de Spark.

## 7. Organisation du Data Lake

- Bronze : événements JSON bruts et référentiel des restaurants.
- Silver : événements nettoyés, dédupliqués et stockés en Parquet, partitionnés par ville.
- Gold : agrégations analytiques prévues pour le Jalon 2.

## 8. État d'avancement

- [x] Partie 1 : infrastructure distribuée.
- [x] Partie 2 : traitements batch avec RDD.
- [x] Partie 3 : DataFrames et Spark SQL.
- [ ] Partie 4 : Structured Streaming.
- [ ] Partie 5 : pipeline analytique et Delta Lake.
- [ ] Partie 6 : GraphX et GraphFrames.

## 9. Sécurité et limites

L'environnement est destiné au développement académique local. Les identifiants de démonstration doivent être remplacés avant tout déploiement externe.

Le producteur fonctionne actuellement en mode fichier. Le mode Kafka sera développé lors du Jalon 2.

## 10. Arrêt de l'infrastructure

```bash
docker compose down
```

Les volumes persistants sont conservés. Ne pas utiliser l'option `-v` sauf si la suppression des données est volontaire.
# Environment variables and secrets
.env
.env.*
!.env.example