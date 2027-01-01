from heapq import heappop, heappush


class ChestFreezers:
    def __init__(self, layers: list[int]):
        sizes = [1, 2]
        while len(sizes) < max(layers):
            sizes.append(sizes[-1] + sizes[-2])
        # Layers are counted from the bottom here. All layers beneath `high` are full.
        self.size = [sizes[:n][::-1] for n in layers]
        self.used = [[0] * n for n in layers]
        self.high = [0] * len(layers)
        self.first = [[[] for _ in range(n)] for n in layers]  # heaviest on top, then smallest id
        self.last = [[[] for _ in range(n)] for n in layers]  # lightest on top, then largest id
        self.ids = set()
        self.tubs = []  # one entry per stow, as an id can be used again: [layer or -1, good until]

    def _put(self, f: int, layer: int, weight: int, id: int, tub: int) -> None:
        self.tubs[tub][0] = layer
        self.used[f][layer] += 1
        heappush(self.first[f][layer], (-weight, id, tub))
        heappush(self.last[f][layer], (weight, -id, tub))

    def _peek(self, heap: list, layer: int) -> tuple:
        while self.tubs[heap[0][2]][0] != layer:
            heappop(heap)
        return heap[0]

    def stow(self, time: int, freezer: int, id: int, weight: int, keep: int) -> bool:
        if freezer >= len(self.size) or id in self.ids:
            return False
        size, used, layer = self.size[freezer], self.used[freezer], self.high[freezer]
        if used[layer] == size[layer]:
            layer += 1
            if layer == len(size):
                return False
            self.high[freezer] = layer
        self.ids.add(id)
        self.tubs.append([layer, time + keep])
        self._put(freezer, layer, weight, id, len(self.tubs) - 1)
        return True

    def serve(self, time: int, freezer: int, count: int) -> list[int]:
        good = []
        if freezer >= len(self.size):
            return good
        size, used = self.size[freezer], self.used[freezer]
        first, last = self.first[freezer], self.last[freezer]
        for _ in range(count):
            high = self.high[freezer]
            if not used[high]:
                break
            layer, best = high, self._peek(first[high], high)
            if high and 2 * used[high] < size[high]:
                below = self._peek(first[high - 1], high - 1)
                if below < best:
                    layer, best = high - 1, below
            _, id, tub = best
            self.tubs[tub][0] = -1
            used[layer] -= 1
            if layer != high:
                weight, negative, dropped = self._peek(last[high], high)
                used[high] -= 1
                self._put(freezer, layer, weight, -negative, dropped)
            if not used[high] and high:
                self.high[freezer] -= 1
            self.ids.remove(id)
            if time <= self.tubs[tub][1]:
                good.append(id)
        return good
