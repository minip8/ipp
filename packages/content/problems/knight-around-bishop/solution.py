from collections import deque


class Solution:
    def minKnightMoves(self, n: int, knight: list[int], target: list[int], bishop: list[int]) -> int:
        br, bc = bishop

        def attacked(r: int, c: int) -> bool:
            return (r, c) != (br, bc) and abs(r - br) == abs(c - bc)

        # State: (row, col, bishop captured). Captured is 1 only after landing on the bishop.
        start = (knight[0], knight[1], 0)
        dist = {start: 0}
        queue = deque([start])
        moves = ((1, 2), (2, 1), (2, -1), (1, -2), (-1, -2), (-2, -1), (-2, 1), (-1, 2))
        while queue:
            r, c, captured = queue.popleft()
            if [r, c] == target:
                return dist[(r, c, captured)]
            for dr, dc in moves:
                nr, nc = r + dr, c + dc
                if not (0 <= nr < n and 0 <= nc < n):
                    continue
                if not captured and attacked(nr, nc):
                    continue
                state = (nr, nc, captured or (nr, nc) == (br, bc))
                if state not in dist:
                    dist[state] = dist[(r, c, captured)] + 1
                    queue.append(state)
        return -1
