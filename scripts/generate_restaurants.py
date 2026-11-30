
import json
import random
from pathlib import Path

random.seed(42)

cities = {
    "Casablanca": (33.5731, -7.5898),
    "Rabat": (34.0209, -6.8416),
    "Sale": (34.0531, -6.7985),
    "Marrakech": (31.6295, -7.9811),
    "Tanger": (35.7595, -5.8340),
    "Fes": (34.0331, -5.0003),
    "Agadir": (30.4278, -9.5981),
    "Meknes": (33.8935, -5.5473)
}

categories = [
    "pizza", "tacos", "sushi", "marocain",
    "burger", "italien", "asiatique", "grillades"
]

restaurants = []

for i in range(1, 201):
    city = random.choice(list(cities))
    latitude, longitude = cities[city]
    category = random.choice(categories)

    restaurant = {
        "restaurant_id": f"R-{i:03d}",
        "name": f"Restaurant {category.capitalize()} {i:03d}",
        "city": city,
        "category": category,
        "latitude": round(latitude + random.uniform(-0.02, 0.02), 6),
        "longitude": round(longitude + random.uniform(-0.02, 0.02), 6)
    }

    restaurants.append(restaurant)

output = Path(__file__).resolve().parent.parent / "data" / "restaurants.json"
output.parent.mkdir(parents=True, exist_ok=True)

with output.open("w", encoding="utf-8") as f:
    for restaurant in restaurants:
        f.write(json.dumps(restaurant, ensure_ascii=False) + "\n")

print("Nombre de restaurants :", len(restaurants))
print("Fichier genere :", output)
print("Premier restaurant :", restaurants[0])
