from bisect import bisect_right


class Solution:
    def bestRange(self, plants: list[int], ranges: list[list[int]]) -> int:
        plants = sorted(plants)
        # The sum of the plants is the same for every range, so the sum of the pots decides.
        best, least = -1, None
        for r, pots in enumerate(ranges):
            if max(pots) < plants[-1]:
                continue
            total = done = 0  # plants[:done] have a pot
            for pot in sorted(pots):
                fits = bisect_right(plants, pot, done)
                total += pot * (fits - done)
                done = fits
            if least is None or total < least:
                best, least = r, total
        return best
