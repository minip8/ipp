class Solution:
    def bestDisplay(self, counters: list[int], k: int, presses: int) -> int:
        best = 0
        for bit in range((max(counters) + presses).bit_length() - 1, -1, -1):
            mask = best | 1 << bit
            costs = []  # presses until each number contains every bit of mask
            for number in counters:
                missing = mask & ~number
                if missing:
                    low = (1 << missing.bit_length()) - 1  # the highest missing bit and all below
                    costs.append((mask & low) - (number & low))
                else:
                    costs.append(0)
            costs.sort()
            if sum(costs[:k]) <= presses:
                best = mask
        return best
