class Solution:
    def bestDam(self, land: list[str]) -> list[int]:
        width = len(land[0]) + 1
        # Border cells are "|"; index -1 is one of them too.
        cells = "|".join(land) + "|" * (width + 1)
        far = 10**9

        def spread(sources: list[int]) -> list[int]:
            """Minutes to every cell. Dams are reached but not left."""
            dist = [far] * len(cells)
            for i in sources:
                dist[i] = 0
            layer, time = sources, 0
            while layer:
                time += 1
                reached = []
                for i in layer:
                    for j in (i - 1, i + 1, i - width, i + width):
                        if dist[j] == far and cells[j] != "|":
                            dist[j] = time
                            if cells[j] != "#":
                                reached.append(j)
                layer = reached
            return dist

        fields = [i for i, ch in enumerate(cells) if ch == "F"]
        water = spread([i for i, ch in enumerate(cells) if ch == "S"])
        routes = [(water[f], spread([f])) for f in fields]
        best, dam = max(water[f] for f in fields), None
        for i, ch in enumerate(cells):
            if ch == "#" and water[i] < best:
                last = max(min(now, water[i] + dist[i]) for now, dist in routes)
                if last < best:
                    best, dam = last, i
        if best >= far:
            return [-1, -1, -1]
        return [best, -1, -1] if dam is None else [best, dam // width, dam % width]
