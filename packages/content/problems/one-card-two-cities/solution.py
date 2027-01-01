from collections import defaultdict


class Solution:
    def suspicious(self, payments: list[str], limit: int, gap: int) -> list[int]:
        flagged = [False] * len(payments)
        by_card = defaultdict(list)
        for i, line in enumerate(payments):
            card, minute, amount, city = line.split(",")
            by_card[card].append((int(minute), i, city))
            flagged[i] = int(amount) > limit
        for group in by_card.values():
            group.sort()
            cities = defaultdict(int)  # city -> payments in the window group[lo:hi]
            lo = hi = 0
            for minute, i, _ in group:
                while hi < len(group) and group[hi][0] <= minute + gap:
                    cities[group[hi][2]] += 1
                    hi += 1
                while group[lo][0] < minute - gap:
                    city = group[lo][2]
                    cities[city] -= 1
                    if cities[city] == 0:
                        del cities[city]
                    lo += 1
                if len(cities) > 1:
                    flagged[i] = True
        return [i for i, f in enumerate(flagged) if f]
