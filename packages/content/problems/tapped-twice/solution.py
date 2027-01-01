class Solution:
    def purchases(self, taps: list[list[int]]) -> list[list[int]]:
        latest = {}  # (band, stall, cents) -> time of the latest tap
        rows = []
        for time, band, stall, cents in sorted((t[3], t[0], t[1], t[2]) for t in taps):
            key = (band, stall, cents)
            if key not in latest or time - latest[key] > 60:
                rows.append([band, stall, cents, time])
            latest[key] = time
        return rows
