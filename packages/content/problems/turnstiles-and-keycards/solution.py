class Solution:
    def fewestSteps(self, plan: list[str]) -> int:
        rows, cols = len(plan), len(plan[0])
        turnstile = {"^": (-1, 0), "v": (1, 0), "<": (0, -1), ">": (0, 1)}
        every_way = list(turnstile.values())
        # ways[cell]: (next cell, keycard picked up there, keycard needed there)
        ways = [[] for _ in range(rows * cols)]
        start = end = 0
        for r in range(rows):
            for c in range(cols):
                here = plan[r][c]
                if here == "#":
                    continue
                if here == "S":
                    start = r * cols + c
                elif here == "X":
                    end = r * cols + c
                for way in [turnstile[here]] if here in turnstile else every_way:
                    y, x = r + way[0], c + way[1]
                    if not (0 <= y < rows and 0 <= x < cols) or plan[y][x] == "#":
                        continue
                    there = plan[y][x]
                    if turnstile.get(there, way) != way:
                        continue
                    card = 1 << ord(there) - ord("a") if "a" <= there <= "f" else 0
                    door = 1 << ord(there) - ord("A") if "A" <= there <= "F" else 0
                    ways[r * cols + c].append((y * cols + x, card, door))
        seen = [bytearray(64) for _ in range(rows * cols)]
        seen[start][0] = 1
        level, steps = [(start, 0)], 0
        while level:
            steps += 1
            later = []
            for cell, cards in level:
                for there, card, door in ways[cell]:
                    if door & ~cards:
                        continue
                    if there == end:
                        return steps
                    held = cards | card
                    if not seen[there][held]:
                        seen[there][held] = 1
                        later.append((there, held))
            level = later
        return -1
