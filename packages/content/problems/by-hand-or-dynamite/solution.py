class Solution:
    def mostGems(self, parent: list[int], gems: list[int], wages: int) -> int:
        LEVELS = 30  # 10^9 < 2^30: after 30 blasts every chamber is empty and the best gain is 0
        children = [[] for _ in parent]
        for chamber, p in enumerate(parent):
            if p >= 0:
                children[p].append(chamber)
        order = [parent.index(-1)]
        for chamber in order:
            order += children[chamber]

        # best[u][h]: most gems from u and everything below it, after h blasts above u
        best = [None] * len(parent)
        for u in reversed(order):
            g = gems[u]
            if children[u]:
                below = best[children[u][0]]
                for c in children[u][1:]:
                    below = [a + b for a, b in zip(below, best[c])]
                here = [max((g >> h) - wages + below[h], (g >> h + 1) + below[h + 1]) for h in range(LEVELS)]
            else:
                here = [max((g >> h) - wages, g >> h + 1) for h in range(LEVELS)]
            here.append(0)
            best[u] = here
        return best[order[0]][0]
