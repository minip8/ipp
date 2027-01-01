class Solution:
    def earliestArrival(self, n: int, sailings: list[list[int]], source: int, target: int, ready: int) -> int:
        never = float("inf")
        best = [never] * n
        best[source] = ready
        for start, end, depart, arrive in sorted(sailings, key=lambda s: s[2]):
            if best[start] <= depart and arrive < best[end]:
                best[end] = arrive
        return -1 if best[target] == never else best[target]
