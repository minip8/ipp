class Solution:
    def countTiles(self, n: int, moves: list[list[int]]) -> list[int]:
        # A border of empty hooks saves the bounds checks.
        width = n + 2
        wall = [0] * (width * width)
        steps = (-width - 1, -width, -width + 1, -1, 1, width - 1, width, width + 1)
        for colour, column, row in moves:
            at = (row + 1) * width + column + 1
            wall[at] = colour
            other = 3 - colour
            for step in steps:
                end = at + step
                while wall[end] == other:
                    end += step
                if wall[end] == colour:
                    for hook in range(at + step, end, step):
                        wall[hook] = colour
        return [wall.count(1), wall.count(2)]
