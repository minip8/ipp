class Solution:
    def invited(self, skippers: list[str], scores: list[int], recent: list[bool],
                minTrips: int, minAverage: int, minRecentPercent: int) -> list[str]:
        totals = {}  # name -> [trips, sum of scores, recent trips]
        for name, score, is_recent in zip(skippers, scores, recent):
            t = totals.setdefault(name, [0, 0, 0])
            t[0] += 1
            t[1] += score
            t[2] += is_recent
        return sorted(
            name
            for name, (trips, score, fresh) in totals.items()
            if trips >= minTrips
            and score >= minAverage * trips
            and 100 * fresh >= minRecentPercent * trips
        )
