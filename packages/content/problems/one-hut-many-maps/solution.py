class Solution:
    def groupListings(self, names: list[str], spots: list[list[int]], minScore: int, maxDistance: int) -> list[list[int]]:
        n = len(names)
        words = [set(name.split()) for name in names]
        parent = list(range(n))

        def find(i):
            while parent[i] != i:
                parent[i] = parent[parent[i]]
                i = parent[i]
            return i

        limit = maxDistance * maxDistance
        for i in range(n):
            x, y = spots[i]
            mine = words[i]
            for j in range(i):
                dx = spots[j][0] - x
                dy = spots[j][1] - y
                if dx * dx + dy * dy > limit:
                    continue
                common = len(mine & words[j])
                if 100 * common > minScore * (len(mine) + len(words[j]) - common):
                    parent[find(i)] = find(j)

        groups = {}
        for i in range(n):
            groups.setdefault(find(i), []).append(i)
        return list(groups.values())
