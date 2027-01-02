SPECIES_BONUS = 50


class Record:
    def __init__(self, time, detector, species, loudness):
        self.time = time
        self.detector = detector
        self.species = species
        self.loudness = loudness

    def same_as(self, other):
        return (self.time == other.time and self.detector == other.detector
                and self.species == other.species and self.loudness == other.loudness)


class RecordStore:
    """All records, sorted by time."""

    def __init__(self, rows):
        self.records = [Record(*row) for row in rows]

    def first_at_or_after(self, time):
        """The position of the first record that is not before the time; the number of records if there is none."""
        low = 0
        high = len(self.records)
        while low < high:
            middle = (low + high) // 2
            if self.records[middle].time < time:
                low = middle + 1
            else:
                high = middle
        return low

    def window(self, start, length):
        """The records of one window, each only once."""
        seen = set()
        chosen = []
        for i in range(self.first_at_or_after(start), self.first_at_or_after(start + length)):
            r = self.records[i]
            key = (r.time, r.detector, r.species, r.loudness)
            if key not in seen:
                seen.add(key)
                chosen.append(r)
        return chosen


class Solution:
    def rankings(self, records: list[list[int]], starts: list[int], length: int, top: int) -> list[list[list[int]]]:
        store = RecordStore(records)
        return [self.rank(store.window(start, length), top) for start in starts]

    def rank(self, records, top):
        """The best detectors of one window: [detector, score, number of species]."""
        loudness = {}
        species = {}
        for r in records:
            loudness[r.detector] = loudness.get(r.detector, 0) + r.loudness
            species.setdefault(r.detector, set()).add(r.species)
        rows = [[d, loudness[d] + SPECIES_BONUS * len(species[d]), len(species[d])] for d in loudness]
        rows.sort(key=lambda row: (-row[1], -row[2], row[0]))
        return rows[:top]
