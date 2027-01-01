class KiteField:
    def __init__(self, ours: list[int], limit: int, rest: int):
        self.ours = set(ours)
        self.limit = limit
        self.rest = rest
        self.clock = 0
        self.kites = {}  # kite in the air -> (height, time it was moved there)
        self.layers = {}  # height -> strength
        self.levels = {}  # height in use -> [wind, calm since, number of kites]

    def _leave(self, kite):
        height = self.kites.pop(kite)[0]
        self.levels[height][2] -= 1
        if not self.levels[height][2]:
            del self.levels[height]

    def fly(self, time: int, kite: int, height: int) -> bool:
        if time < self.clock or (kite in self.kites and self.kites[kite][0] == height):
            return False
        self.clock = time
        if kite in self.kites:
            self._leave(kite)
        if height not in self.levels:
            wind = sum(s * 10000 // (10000 + (height - a) ** 2) for a, s in self.layers.items())
            self.levels[height] = [wind, 0, 0]
        self.levels[height][2] += 1
        self.kites[kite] = (height, time)
        return True

    def land(self, time: int, kite: int) -> bool:
        if time < self.clock or kite not in self.kites:
            return False
        self.clock = time
        self._leave(kite)
        return True

    def setLayer(self, time: int, height: int, strength: int) -> bool:
        old = self.layers.get(height, 0)
        if time < self.clock or old == strength:
            return False
        self.clock = time
        if strength:
            self.layers[height] = strength
        else:
            del self.layers[height]
        limit = self.limit
        for h, level in self.levels.items():
            spread = 10000 + (h - height) ** 2
            before = level[0]
            level[0] = after = before + strength * 10000 // spread - old * 10000 // spread
            if after <= limit < before:
                level[1] = time
        return True

    def inspect(self, time: int) -> list[int]:
        if time < self.clock:
            return []
        self.clock = time
        latest = time - self.rest
        best, steady = 0, []
        for kite, (height, moved) in self.kites.items():
            wind, calm, _ = self.levels[height]
            if wind <= self.limit and moved <= latest and calm <= latest:
                if kite in self.ours:
                    steady.append((-height, kite))
                elif height > best:
                    best = height
        if not best:
            return []
        return [kite for height, kite in sorted(steady) if -height >= best]
