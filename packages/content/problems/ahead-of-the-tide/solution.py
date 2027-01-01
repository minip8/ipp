class Solution:
    def minutesToGate(self, flats: list[str], height: list[list[int]]) -> int:
        rows, cols = len(flats), len(flats[0])
        start = next((r, row.index("S")) for r, row in enumerate(flats) if "S" in row)
        if height[start[0]][start[1]] <= 0:
            return -1
        reached = [[cell == "#" for cell in row] for row in flats]
        reached[start[0]][start[1]] = True
        edge, minute = [start], 0
        while edge:
            minute += 1
            after = []
            for r, c in edge:
                for y, x in ((r - 1, c), (r + 1, c), (r, c - 1), (r, c + 1)):
                    if 0 <= y < rows and 0 <= x < cols and not reached[y][x] and height[y][x] > minute:
                        if flats[y][x] == "G":
                            return minute
                        reached[y][x] = True
                        after.append((y, x))
            edge = after
        return -1
