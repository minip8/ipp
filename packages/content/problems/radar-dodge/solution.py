class Solution:
    def safestRoute(self, sea: list[str]) -> list[int]:
        width = len(sea[0]) + 1
        cells = "#".join(sea) + "#" * (width + 1)  # a border of land, also reached by index -1
        start, goal, radar = cells.index("A"), cells.index("B"), cells.index("R")
        y, x = divmod(radar, width)
        distance = [-1 if ch == "#" else abs(i // width - y) + abs(i % width - x) for i, ch in enumerate(cells)]

        # Flood from the start, always through the farthest cells first.
        safety = distance[start]
        waiting = [[] for _ in range(safety + 1)]
        waiting[safety].append(start)
        seen = [d < 0 for d in distance]
        seen[start] = True
        while safety >= 0 and not seen[goal]:
            stack = waiting[safety]
            while stack:
                i = stack.pop()
                for j in (i - 1, i + 1, i - width, i + width):
                    if not seen[j]:
                        seen[j] = True
                        waiting[min(safety, distance[j])].append(j)
            if not seen[goal]:
                safety -= 1
        if safety < 0:
            return [-1, -1]
        safety = min(safety, distance[goal])

        allowed = [d >= safety for d in distance]
        allowed[start] = False
        steps, layer = 0, [start]
        while True:
            steps += 1
            reached = []
            for i in layer:
                for j in (i - 1, i + 1, i - width, i + width):
                    if allowed[j]:
                        if j == goal:
                            return [safety, steps]
                        allowed[j] = False
                        reached.append(j)
            layer = reached
