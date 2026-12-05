"""Pytest unit tests for the Layer 2 K-Means service. Run with: pytest"""
import numpy as np

from cluster import ARCHETYPE_LABELS, benchmark_matrix, compute_elbow_k, train_archetypes


def test_elbow_inertia_never_increases():
    sse = compute_elbow_k(benchmark_matrix(), max_k=6)
    assert len(sse) == 6
    assert all(a >= b - 1e-9 for a, b in zip(sse, sse[1:]))


def test_clusters_match_archetypes_in_order():
    model, labels = train_archetypes()
    assert labels == ARCHETYPE_LABELS
    assert model.cluster_centers_.shape == (4, 4)
    # every benchmark sample must land in the cluster of its own archetype
    assert list(model.predict(benchmark_matrix())) == [i // 3 for i in range(12)]


def test_night_owl_centroid_has_highest_night_ratio():
    model, _ = train_archetypes()
    assert int(np.argmax(model.cluster_centers_[:, 0])) == 1
