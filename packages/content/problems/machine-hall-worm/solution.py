class Solution:
    def fewestCrashes(self, hall: list[str], spread: int, crash: int, repair: int) -> int:
        rows, cols = len(hall), len(hall[0])

        def crashes(off_row: int, off_col: int) -> int:
            clean, since = set(), {}
            for r in range(rows):
                for c in range(cols):
                    if r == off_row or c == off_col:
                        continue
                    if hall[r][c] == ".":
                        clean.add((r, c))
                    elif hall[r][c] == "*":
                        since[r, c] = 0
            hour = crashed = 0
            while since:
                hour += 1
                near = {}
                for r, c in since:
                    for y in (r - 1, r, r + 1):
                        for x in (c - 1, c, c + 1):
                            near[y, x] = near.get((y, x), 0) + 1
                after = {}
                for cell, start in since.items():
                    if near[cell] - 1 >= crash:  # it counted itself
                        crashed += 1
                    elif hour - start < repair:
                        after[cell] = start
                for cell, count in near.items():
                    if count >= spread and cell in clean:
                        clean.remove(cell)
                        after[cell] = hour
                since = after
            return crashed

        choices = [(-1, -1)] + [(r, -1) for r in range(rows)] + [(-1, c) for c in range(cols)]
        return min(crashes(r, c) for r, c in choices)
