class Solution:
    def commands(self, cave: list[str]) -> str:
        rows, cols = len(cave), len(cave[0])

        def is_open(r: int, c: int) -> bool:
            return 0 <= r < rows and 0 <= c < cols and cave[r][c] != "#"

        floor = lift = down = left = right = up = 0  # bit sets of cells; the last four can move that way
        for r in range(rows):
            for c in range(cols):
                bit = 1 << (r * cols + c)
                if cave[r][c] == "E":
                    lift = bit
                elif cave[r][c] == ".":
                    floor |= bit
                    if is_open(r + 1, c):
                        down |= bit
                    if is_open(r, c - 1):
                        left |= bit
                    if is_open(r, c + 1):
                        right |= bit
                    if is_open(r - 1, c):
                        up |= bit
        if not floor:
            return ""
        came = {floor: None}  # set of positions -> (set before, command)
        queue = [floor]
        for s in queue:
            for command, t in (
                ("D", (s & down) << cols | s & ~down),
                ("L", (s & left) >> 1 | s & ~left),
                ("R", (s & right) << 1 | s & ~right),
                ("U", (s & up) >> cols | s & ~up),
            ):
                t &= ~lift
                if t in came:
                    continue
                came[t] = (s, command)
                if not t:
                    answer = []
                    while came[t]:
                        t, command = came[t]
                        answer.append(command)
                    return "".join(reversed(answer))
                queue.append(t)
        return ""
