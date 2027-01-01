from collections import deque


class Solution:
    def winningSteps(self, garden: list[str]) -> str:
        cells = [(r, c) for r, row in enumerate(garden) for c, square in enumerate(row) if square != "#"]
        number = {cell: i for i, cell in enumerate(cells)}
        # the neighbours of each cell in the order D, L, R, U
        steps = [
            [(name, number[r + dr, c + dc]) for name, dr, dc in (("D", 1, 0), ("L", 0, -1), ("R", 0, 1), ("U", -1, 0))
             if (r + dr, c + dc) in number]
            for r, c in cells
        ]
        worms = [i for i, (r, c) in enumerate(cells) if garden[r][c] == "w"]  # by row, then column
        total = len(worms)
        bit = [0] * len(cells)
        for w, cell in enumerate(worms):
            bit[cell] = 1 << w
        away = [self._distances(steps, cell) for cell in worms]

        # follow[mask][cell]: where the hedgehog goes from `cell` while the worms in `mask` are left
        follow = [None]
        for mask in range(1, 1 << total):
            left = [away[w] for w in range(total) if mask >> w & 1]
            row = []
            for cell, around in enumerate(steps):
                target = min(left, key=lambda d: d[cell])
                row.append(next((to for _, to in around if target[to] < target[cell]), cell))
            follow.append(row)

        me = next(i for i, (r, c) in enumerate(cells) if garden[r][c] == "B")
        hog = next(i for i, (r, c) in enumerate(cells) if garden[r][c] == "H")
        size = len(cells)
        seen = {(((1 << total) - 1) * 8 * size + me) * size + hog}
        queue = [(me, hog, (1 << total) - 1, 0)]
        came = [(-1, "")]  # for each queue entry: the entry before it and the step taken

        for at, (me, hog, mask, mine) in enumerate(queue):
            for name, to in steps[me]:
                rest, eaten = mask, mine
                if rest & bit[to]:
                    rest ^= bit[to]
                    eaten += 1
                hog_to = hog
                if rest:
                    hog_to = follow[rest][hog]
                    rest &= ~bit[hog_to]
                if not rest:
                    if 2 * eaten > total:
                        return self._path(came, at) + name
                    continue
                if rest != mask and 2 * (total - rest.bit_count() - eaten) >= total:
                    continue  # the hedgehog has half of the worms already
                key = ((rest * 8 + eaten) * size + to) * size + hog_to
                if key not in seen:
                    seen.add(key)
                    queue.append((to, hog_to, rest, eaten))
                    came.append((at, name))
        return ""

    def _distances(self, steps, start):
        dist = [len(steps)] * len(steps)
        dist[start] = 0
        queue = deque([start])
        while queue:
            cell = queue.popleft()
            for _, to in steps[cell]:
                if dist[to] > dist[cell] + 1:
                    dist[to] = dist[cell] + 1
                    queue.append(to)
        return dist

    def _path(self, came, at):
        names = []
        while at >= 0:
            at, name = came[at]
            names.append(name)
        return "".join(reversed(names))
