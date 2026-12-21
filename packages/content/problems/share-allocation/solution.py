from itertools import groupby


class Solution:
    def unfilledBidders(self, bids: list[list[int]], totalShares: int) -> list[int]:
        order = sorted(bids, key=lambda b: (-b[2], b[3], b[0]))  # price desc, then time, then id
        left = totalShares
        unfilled = []
        for _, level in groupby(order, key=lambda b: b[2]):
            level = list(level)
            demand = sum(b[1] for b in level)
            if left >= demand:
                left -= demand
                continue
            # Shares run out here: one share each to the earliest `left` bids first.
            unfilled += [b[0] for b in level[left:]]
            left = 0
        return sorted(unfilled)
