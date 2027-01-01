from itertools import accumulate


class Solution:
    def cheapestCrews(self, fees: list[int], skills: str) -> list[int]:
        asked = {"C": [], "M": [], "B": [], "-": []}
        for fee, skill in zip(fees, skills):
            asked[skill].append(fee)
        # Each unit raises both counts by one: a cook with a medic, or one person who can do both.
        units = [c + m for c, m in zip(sorted(asked["C"]), sorted(asked["M"]))] + asked["B"]
        units.sort()
        totals = list(accumulate(units))
        return totals + [-1] * (len(fees) - len(totals))
