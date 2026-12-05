"""
GitKairos ML service (Layer 2): thin, independent Python component.

Trains K-Means (k=4, centroids seeded per archetype so cluster i == archetype i) on the
reference benchmark and prints JSON with the centroids and the elbow-method SSE for k=1..6.
Node runs this once and caches the answer.
"""
import json

from cluster import benchmark_matrix, compute_elbow_k, train_archetypes

if __name__ == "__main__":
    model, _labels = train_archetypes()
    print(json.dumps({
        "centroids": [[round(float(v), 3) for v in row] for row in model.cluster_centers_],
        "elbowSse": [round(float(v), 4) for v in compute_elbow_k(benchmark_matrix(), max_k=6)],
    }))
