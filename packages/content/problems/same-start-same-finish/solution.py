class Solution:
    def bestWalk(self, tiles: list[int]) -> int:
        lowest = {}  # number on a tile -> smallest sum of the tiles before one showing it
        total = 0
        best = tiles[0]
        for x in tiles:
            if x not in lowest or total < lowest[x]:
                lowest[x] = total
            total += x
            if total - lowest[x] > best:
                best = total - lowest[x]
        return best
