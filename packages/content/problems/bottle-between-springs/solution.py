class Solution:
    def planHike(self, grid: list[str]) -> list[int]:
        rows, cols = len(grid), len(grid[0])
        cells = {(r, c): grid[r][c] for r in range(rows) for c in range(cols) if grid[r][c] != "#"}
        start = next(p for p, ch in cells.items() if ch == "A")
        hut = next(p for p, ch in cells.items() if ch == "B")

        def legs_from(place):
            """Fewest steps to each spring and the hut without a stop on the way."""
            dist, queue, found = {place: 0}, [place], []
            for r, c in queue:
                for p in ((r, c + 1), (r + 1, c), (r, c - 1), (r - 1, c)):
                    if p not in cells or p in dist:
                        continue
                    dist[p] = dist[r, c] + 1
                    if cells[p] in "oB":
                        found.append((p, dist[p]))
                    else:
                        queue.append(p)
            return found

        places = [start] + [p for p, ch in cells.items() if ch == "o"]
        legs = [(u, v, steps) for u in places for v, steps in legs_from(u)]

        longest, count = {start: 0}, 0  # smallest possible longest leg after `count` legs
        while hut not in longest:
            count += 1
            if count > len(places):
                return [-1, -1, -1]
            after = {}
            for u, v, steps in legs:
                if u in longest:
                    need = max(longest[u], steps)
                    if need < after.get(v, need + 1):
                        after[v] = need
            longest = after
        bottle = longest[hut]

        short = [leg for leg in legs if leg[2] <= bottle]
        total = {start: 0}
        for _ in range(count):
            after = {}
            for u, v, steps in short:
                if u in total:
                    walked = total[u] + steps
                    if walked < after.get(v, walked + 1):
                        after[v] = walked
            total = after
        return [count - 1, bottle, total[hut]]
