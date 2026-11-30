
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


def generate_events(n):
    events = []
    order_number = 0
    duplicates = 0
    late_events = 0

    while len(events) < n:
        order_number += 1
        restaurant = random.choice(restaurants)

        order = {
            "order_id": f"ORD-{order_number:07d}",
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

        start_time = BASE_TIME + timedelta(seconds=order_number * 30)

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

    print("Evenements generes :", len(events))
    print("Doublons injectes :", duplicates)
    print("Retards injectes :", late_events)

    return [event for _, event in events]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=["file"], default="file")
    parser.add_argument("--n", type=int, default=50000)
    args = parser.parse_args()

    if args.n <= 0:
        parser.error("--n doit etre positif")

    events = generate_events(args.n)

    output = DATA_DIR / "orders_history.jsonl"

    with output.open("w", encoding="utf-8") as f:
        for event in events:
            f.write(json.dumps(event, ensure_ascii=False) + "\n")

    print("Fichier genere :", output)


if __name__ == "__main__":
    main()
