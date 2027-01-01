def minus(a, b):
    return a[0] - b[0], a[1] - b[1], a[2] - b[2]


def dot(a, b):
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]


def closer(a, b, p, q, equal=False):
    """Whether the angle between a and b is smaller than (or equal to) the one below 90 degrees
    whose squared cosine is p / q."""
    d = dot(a, b)
    if d <= 0:
        return False
    left, right = q * d * d, p * dot(a, a) * dot(b, b)
    return left > right or (equal and left == right)


class Solution:
    def planBeams(self, stations: list[list[int]], relays: list[list[int]], others: list[list[int]], most: int) -> list[list[int]]:
        choices = []
        for station in stations:
            away = [minus(o, station) for o in others]
            usable = []
            for r, relay in enumerate(relays):
                beam = minus(relay, station)
                if closer(station, beam, 1, 2, equal=True) and not any(closer(beam, o, 3, 4) for o in away):
                    usable.append(r)
            choices.append(usable)

        served = [[] for _ in relays]  # per relay: (direction, band) of its stations
        plan = [[-1, -1] for _ in stations]
        for s in sorted(range(len(stations)), key=lambda s: len(choices[s])):
            for r in sorted(choices[s], key=lambda r: len(served[r])):
                if len(served[r]) >= most:
                    break
                beam = minus(stations[s], relays[r])
                taken = {band for other, band in served[r] if closer(beam, other, 97, 100)}
                if len(taken) < 4:
                    band = min(b for b in range(4) if b not in taken)
                    served[r].append((beam, band))
                    plan[s] = [r, band]
                    break
        return plan
