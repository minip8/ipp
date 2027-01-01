class Solution:
    def handOut(self, likes: list[list[int]], points: list[int]) -> list[int]:
        MOD = 10**9 + 7
        full = 1 << len(likes)
        fans = [[] for _ in points]
        for pupil, liked in enumerate(likes):
            for j in liked:
                fans[j].append(1 << pupil)
        # Indexed by the set of pupils who have an instrument; best is -1 if that set is impossible.
        ways = [0] * full
        best = [-1] * full
        ways[0], best[0] = 1, 0
        for liked_by, worth in zip(fans, points):
            if not liked_by:
                continue
            for have in range(full - 1, -1, -1):
                count, top = ways[have], best[have]
                for bit in liked_by:
                    if have & bit:
                        before = best[have ^ bit]
                        if before >= 0:
                            count += ways[have ^ bit]
                            if before + worth > top:
                                top = before + worth
                ways[have], best[have] = count % MOD, top
        return [ways[-1], best[-1]]
