class Solution:
    def fewestMoves(self, yard: list[str], train: list[list[int]], goal: list[int]) -> int:
        cols = len(yard[0])
        open_cells = {r * cols + c for r, row in enumerate(yard) for c, x in enumerate(row) if x == "."}
        near = {}
        for cell in open_cells:
            r, c = divmod(cell, cols)
            sides = [(r - 1, c), (r + 1, c), (r, c - 1), (r, c + 1)]
            near[cell] = [y * cols + x for y, x in sides if 0 <= x < cols and y * cols + x in open_cells]

        target = goal[0] * cols + goal[1]
        start = tuple(r * cols + c for r, c in train)
        if start[0] == target:
            return 0
        seen = {start}
        level, moves = [start], 0
        while level:
            moves += 1
            following = []
            for state in level:
                kept = state[:-1]  # the cells still occupied once the last car has left
                for cell in near[state[0]]:
                    if cell in kept:
                        continue
                    if cell == target:
                        return moves
                    moved = (cell,) + kept
                    if moved not in seen:
                        seen.add(moved)
                        following.append(moved)
            level = following
        return -1
