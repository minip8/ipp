class Solution:
    def bestVehicle(self, island: list[str], minutes: list[int], cents: list[int]) -> int:
        width = len(island[0]) + 1
        cells = "#".join(island) + "#" * (width + 1)  # a wall behind every row, below and (for index -1) above
        harbour, hotel = cells.index("H"), cells.index("L")
        best = None
        for v in range(4):
            own = str(v)
            seen = bytearray(len(cells))
            seen[harbour] = 1
            layer, moves = [harbour], 0
            while layer and not seen[hotel]:
                moves += 1
                following = []
                for cell in layer:
                    for near in (cell + 1, cell - 1, cell + width, cell - width):
                        if not seen[near] and (cells[near] == own or near == hotel):
                            seen[near] = 1
                            following.append(near)
                layer = following
            if seen[hotel]:
                trip = (moves * minutes[v], moves * cents[v], v)
                if best is None or trip < best:
                    best = trip
        return best[2] if best else -1
