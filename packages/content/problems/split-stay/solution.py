class Solution:
    def splitStays(self, freeNights: list[list[int]], first: int, last: int) -> list[list[int]]:
        reach, start = [], []
        for listed in freeNights:
            nights = set(listed)
            r = first - 1
            while r < last and r + 1 in nights:
                r += 1
            s = last + 1
            while s > first and s - 1 in nights:
                s -= 1
            reach.append(r)
            start.append(s)
        pairs = []
        for a, r in enumerate(reach):
            if r >= first:
                pairs += [[a, b] for b, s in enumerate(start) if b != a and s <= last and s <= r + 1]
        return pairs
