class Solution:
    def restingCell(self, tray: list[str], start: list[int], tilts: list[list[int]], end: int) -> list[int]:
        step = [(0, 0), (-1, 0), (1, 0), (0, -1), (0, 1)]
        rows, cols = len(tray), len(tray[0])
        r, c = start
        now, way = 0, 0
        for time, next_way in tilts + [[end, 0]]:
            time = min(time, end)
            if way:
                dr, dc = step[way]
                for _ in range(time - now):
                    y, x = r + dr, c + dc
                    if not (0 <= y < rows and 0 <= x < cols) or tray[y][x] == "#":
                        break  # stopped until the next change
                    r, c = y, x
            now, way = time, next_way
        return [r, c]
