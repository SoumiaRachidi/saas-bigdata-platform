import json
import random
from pathlib import Path

random.seed(42)

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)

vertices = []
edges = []

NB_TENANTS = 5
NB_USERS = 100
NB_ROLES = 10
NB_RESOURCES = 40

role_names = [
    "Admin",
    "Manager",
    "Analyst",
    "Developer",
    "Support",
    "Finance",
    "HR",
    "Auditor",
    "Editor",
    "Viewer"
]

resource_types = [
    "Dashboard",
    "Database",
    "API",
    "Document",
    "Report"
]

for t in range(1, NB_TENANTS + 1):

    tenant_id = f"TENANT-{t:02d}"

    users = []
    roles = []
    resources = []

    # 1. Generation des utilisateurs
    for u in range(1, NB_USERS + 1):

        user_id = f"{tenant_id}-U-{u:03d}"
        users.append(user_id)

        vertices.append({
            "id": user_id,
            "tenant_id": tenant_id,
            "type": "user",
            "name": f"User-{u:03d}"
        })

    # 2. Generation des roles
    for r in range(1, NB_ROLES + 1):

        role_id = f"{tenant_id}-R-{r:02d}"
        roles.append(role_id)

        vertices.append({
            "id": role_id,
            "tenant_id": tenant_id,
            "type": "role",
            "name": role_names[r - 1]
        })

    # 3. Generation des ressources
    for s in range(1, NB_RESOURCES + 1):

        resource_id = f"{tenant_id}-RES-{s:03d}"
        resources.append(resource_id)

        vertices.append({
            "id": resource_id,
            "tenant_id": tenant_id,
            "type": "resource",
            "name": (
                f"{random.choice(resource_types)}-{s:03d}"
            )
        })

    # 4. Relations utilisateurs -> roles
    for user_id in users:

        selected_roles = random.sample(
            roles,
            random.randint(1, 3)
        )

        for role_id in selected_roles:

            edges.append({
                "src": user_id,
                "dst": role_id,
                "relationship": "HAS_ROLE",
                "tenant_id": tenant_id
            })

    # 5. Relations roles -> ressources
    for role_id in roles:

        selected_resources = random.sample(
            resources,
            random.randint(5, 15)
        )

        for resource_id in selected_resources:

            edges.append({
                "src": role_id,
                "dst": resource_id,
                "relationship": "CAN_ACCESS",
                "tenant_id": tenant_id
            })


# 6. Injection d'une anomalie :
# Un utilisateur possede les 10 roles

anomaly_user = "TENANT-01-U-001"

edges = [
    edge for edge in edges
    if not (
        edge["src"] == anomaly_user
        and edge["relationship"] == "HAS_ROLE"
    )
]

for r in range(1, NB_ROLES + 1):

    edges.append({
        "src": anomaly_user,
        "dst": f"TENANT-01-R-{r:02d}",
        "relationship": "HAS_ROLE",
        "tenant_id": "TENANT-01"
    })


# 7. Injection d'une anomalie inter-tenant

edges.append({
    "src": "TENANT-01-U-002",
    "dst": "TENANT-02-R-01",
    "relationship": "HAS_ROLE",
    "tenant_id": "TENANT-01"
})


# 8. Export JSON Lines

vertices_path = DATA_DIR / "graph_vertices.json"

edges_path = DATA_DIR / "graph_edges.json"

with vertices_path.open("w", encoding="utf-8") as f:
    for vertex in vertices:
        f.write(json.dumps(vertex) + "\n")

with edges_path.open("w", encoding="utf-8") as f:
    for edge in edges:
        f.write(json.dumps(edge) + "\n")


# 9. Statistiques

print("=== GENERATION DU GRAPHE MULTI-TENANT ===")

print("Tenants :", NB_TENANTS)
print("Utilisateurs :", NB_TENANTS * NB_USERS)
print("Roles :", NB_TENANTS * NB_ROLES)
print("Ressources :", NB_TENANTS * NB_RESOURCES)

print("Total sommets :", len(vertices))
print("Total aretes :", len(edges))

print(
    "Relations HAS_ROLE :",
    sum(e["relationship"] == "HAS_ROLE" for e in edges)
)

print(
    "Relations CAN_ACCESS :",
    sum(e["relationship"] == "CAN_ACCESS" for e in edges)
)

print("Anomalies injectees : 2")

print("Fichier sommets :", vertices_path)
print("Fichier aretes :", edges_path)

print("Generation terminee")