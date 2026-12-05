"""
GitKairos ML service (Layer 2): K-Means clustering with scikit-learn.

Feature vector: [night_ratio, weekend_ratio, burstiness, median_session_hours / 6]
The benchmark below is a small SYNTHETIC reference set (3 samples per archetype).
It defines what each archetype looks like; a real user is then matched to the nearest centroid.
"""
import numpy as np
from sklearn.cluster import KMeans

ARCHETYPE_LABELS = ["Steady Daily Pacer", "Night Owl Sprinter", "Weekend Warrior", "Deadline Cruncher"]
SESSION_SCALE = 6.0  # keeps session hours on the same 0..1 scale as the ratios

# columns: night, weekend, burstiness, session hours
_RAW = np.array([
    # Steady Daily Pacer
    [0.10, 0.12, 0.20, 2.0], [0.15, 0.14, 0.25, 2.5], [0.12, 0.18, 0.30, 2.8],
    # Night Owl Sprinter
    [0.45, 0.20, 0.70, 4.2], [0.55, 0.25, 0.80, 4.8], [0.48, 0.18, 0.65, 3.8],
    # Weekend Warrior
    [0.15, 0.70, 0.50, 3.2], [0.20, 0.65, 0.55, 3.5], [0.18, 0.60, 0.48, 3.0],
    # Deadline Cruncher
    [0.35, 0.30, 0.90, 5.5], [0.40, 0.35, 0.85, 5.0], [0.38, 0.28, 0.92, 5.8],
])


def benchmark_matrix():
    """Benchmark with the session-hours column scaled to 0..1."""
    data = _RAW.copy()
    data[:, 3] /= SESSION_SCALE
    return data


def compute_elbow_k(data, max_k=6):
    """Elbow method: sum of squared errors (inertia) for k = 1..max_k."""
    return [KMeans(n_clusters=k, random_state=42, n_init=10).fit(data).inertia_ for k in range(1, max_k + 1)]


def train_archetypes():
    """K-Means with k=4, seeded with each archetype's own mean so cluster i is archetype i."""
    data = benchmark_matrix()
    seeds = np.array([data[i * 3:(i + 1) * 3].mean(axis=0) for i in range(4)])
    model = KMeans(n_clusters=4, init=seeds, n_init=1, random_state=42).fit(data)
    return model, ARCHETYPE_LABELS


if __name__ == "__main__":
    model, labels = train_archetypes()
    for name, centre in zip(labels, model.cluster_centers_):
        print(f"{name}: {centre.round(3)}")
