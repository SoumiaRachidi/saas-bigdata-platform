import time
import uuid
import argparse
import json
import random
from datetime import datetime, timedelta, timezone
from pathlib import Path

random.seed(42)

DATA_DIR = Path(__file__).resolve().parent.parent / "data"

with (DATA_DIR / "restaurants.json").open(encoding="utf-8") as f:
    restaurants = [json.loads(line) for line in f]

BASE_TIME = datetime(2026, 11, 15, tzinfo=timezone.utc)

def generate_events(
    n,
    base_time=BASE_TIME,
    prefix="ORD",
    replay=False
):
    events = []
    order_number = 0
    duplicates = 0
    late_events = 0

    while len(events) < n:
        order_number += 1
        restaurant = random.choice(restaurants)

        order = {
            "order_id": f"{prefix}-{order_number:07d}",
            "restaurant_id": restaurant["restaurant_id"],
            "customer_id": f"C-{random.randint(1, 10000):05d}",
            "city": restaurant["city"],
            "amount_mad": round(random.uniform(30, 500), 2),
            "items_count": random.randint(1, 8),
            "distance_km": round(random.uniform(0.5, 15), 2),
            "courier_id": f"L-{restaurant['city'][:3].upper()}-{random.randint(1, 50):02d}"
        }

        if random.random() < 0.10:
            statuses = ["CREATED", "CANCELLED"]
        else:
            statuses = ["CREATED", "PICKED_UP", "DELIVERED"]

        start_time = base_time + timedelta(seconds=order_number * 30)
        for index, status in enumerate(statuses):
            if len(events) >= n:
                break

            event_time = start_time + timedelta(minutes=index * 5)
            arrival_time = event_time

            if random.random() < 0.05:
                arrival_time += timedelta(
                    minutes=random.randint(1, 15)
                )
                late_events += 1

            event = {
                **order,
                "status": status,
                "event_time": event_time.strftime("%Y-%m-%dT%H:%M:%SZ")
            }

            events.append((arrival_time, event))

            if len(events) < n and random.random() < 0.02:
                events.append(
                    (arrival_time + timedelta(seconds=1), event.copy())
                )
                duplicates += 1

    events.sort(key=lambda item: item[0])

    if replay:
        last_arrival = events[-1][0]
        shift = datetime.now(timezone.utc) - last_arrival

        for _, event in events:
            original_time = datetime.strptime(
                event["event_time"],
                "%Y-%m-%dT%H:%M:%SZ"
            ).replace(tzinfo=timezone.utc)

            corrected_time = original_time + shift

            event["event_time"] = corrected_time.strftime(
                "%Y-%m-%dT%H:%M:%SZ"
            )

    print("Evenements generes :", len(events))
    print("Doublons injectes :", duplicates)
    print("Retards injectes :", late_events)

    return [event for _, event in events]
    print("Evenements generes :", len(events))
    print("Doublons injectes :", duplicates)
    print("Retards injectes :", late_events)

    return [event for _, event in events]

def send_to_kafka(events, bootstrap_servers, topic, rate):
    from kafka import KafkaProducer

    producer = KafkaProducer(
        bootstrap_servers=bootstrap_servers,
        value_serializer=lambda v: json.dumps(v).encode("utf-8"),
        key_serializer=lambda k: k.encode("utf-8"),
        acks="all",
        retries=3
    )

    print("Connexion Kafka :", bootstrap_servers)
    print("Topic :", topic)
    print("Debit cible :", rate, "evenements/seconde")

    sent = 0
    start = time.monotonic()

    try:
        for event in events:
            producer.send(
                topic,
                key=event["order_id"],
                value=event
            ).get(timeout=30)

            sent += 1

            if sent % 100 == 0:
                print("Evenements envoyes :", sent)

            delay = start + sent / rate - time.monotonic()
            if delay > 0:
                time.sleep(delay)

    except KeyboardInterrupt:
        print("Arret manuel du producer")

    finally:
        producer.flush()
        producer.close()

        print("Total confirme :", sent)
        print("Producer arrete")

def main():
    parser = argparse.ArgumentParser()

    parser.add_argument(
        "--mode",
        choices=["file", "kafka"],
        default="file"
    )

    parser.add_argument("--n", type=int, default=50000)
    parser.add_argument("--rate", type=float, default=20)
    parser.add_argument("--bootstrap", default="kafka:29092")
    parser.add_argument("--topic", default="orders")

    args = parser.parse_args()

    if args.n <= 0:
        parser.error("--n doit etre positif")

    if args.rate <= 0:
        parser.error("--rate doit etre positif")

    if args.mode == "file":
        events = generate_events(args.n)

        output = DATA_DIR / "orders_history.jsonl"

        with output.open("w", encoding="utf-8") as f:
            for event in events:
                f.write(json.dumps(event) + "\n")

        print("Fichier genere :", output)

    else:
        prefix = "STREAM-" + uuid.uuid4().hex[:12]

        base_time = datetime.now(timezone.utc)

        events = generate_events(
    args.n,
    base_time=base_time,
    prefix=prefix,
    replay=True
)

        send_to_kafka(
            events,
            args.bootstrap,
            args.topic,
            args.rate
        )


if __name__ == "__main__":
    main()
