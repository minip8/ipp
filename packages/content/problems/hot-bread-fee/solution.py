class Solution:
    def deliveryFees(self, town: list[str], fees: list[int], homes: list[list[int]]) -> list[int]:
        rows, cols = len(town), len(town[0])
        # A border of walls, so that a step never leaves the grid.
        width = cols + 2
        cells = "#" * width + "".join("#" + row + "#" for row in town) + "#" * width
        steps = [-1] * len(cells)
        level = [i for i, cell in enumerate(cells) if cell == "B"]
        for i in level:
            steps[i] = 0
        distance = 0
        while level:
            distance += 1
            reached = []
            for i in level:
                for j in (i - width, i - 1, i + 1, i + width):
                    if steps[j] == -1 and cells[j] != "#":
                        steps[j] = distance
                        reached.append(j)
            level = reached

        answer = []
        for r, c in homes:
            d = steps[(r + 1) * width + c + 1] if 0 <= r < rows and 0 <= c < cols else -1
            answer.append(-1 if d == -1 else fees[min(d, len(fees) - 1)])
        return answer
