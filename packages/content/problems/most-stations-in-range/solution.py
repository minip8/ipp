class Solution:
    def bestKilometre(self, stations: list[list[int]]) -> int:
        changes = []
        for position, reach in stations:
            changes.append((position - reach, 1))
            changes.append((position + reach + 1, -1))
        changes.sort()  # at one place the removals come first, so the count is never too high
        heard = most = best = 0
        for place, change in changes:
            heard += change
            if heard > most:
                most, best = heard, place
        return best
