class Solution:
    def findRoot(self, colours: list[int], edges: list[list[int]]) -> int:
        n = len(colours)
        parents, children = [0] * n, [0] * n
        for a, b in edges:
            if colours[a] == (colours[b] + 1) % 3:
                a, b = b, a
            if colours[b] != (colours[a] + 1) % 3:
                return -1
            children[a] += 1
            parents[b] += 1
            if children[a] > 2 or parents[b] > 1:
                return -1
        return parents.index(0)
