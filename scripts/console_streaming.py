from pyspark.sql import SparkSession
from pyspark.sql import functions as F

spark = SparkSession.builder.appName("SaaS-BigData-Console").getOrCreate()
spark.sparkContext.setLogLevel("ERROR")

schema = "order_id STRING, city STRING, status STRING, amount_mad DOUBLE, event_time TIMESTAMP"

# Lire Kafka et transformer le JSON en colonnes
orders = (
    spark.readStream.format("kafka")
    .option("kafka.bootstrap.servers", "kafka:29092")
    .option("subscribe", "orders")
    .option("startingOffsets", "latest")
    .load()
    .select(F.from_json(F.col("value").cast("string"), schema).alias("d"), "partition", "offset")
    .select("d.*", "partition", "offset")
)

# 1. Flux brut : append = seulement les nouvelles lignes
brut = (
    orders.writeStream.format("console").outputMode("append")
    .option("numRows", 5).option("truncate", "false")
    .trigger(processingTime="10 seconds").start()
)

# 2. Comptage : complete = tout le tableau a chaque lot
comptage = (
    orders.groupBy("city", "status").count().orderBy("city", "status")
    .writeStream.format("console").outputMode("complete")
    .option("numRows", 40)
    .trigger(processingTime="10 seconds").start()
)

# Arret automatique apres 90 secondes
spark.streams.awaitAnyTermination(90)
for q in spark.streams.active:
    q.stop()
spark.stop()