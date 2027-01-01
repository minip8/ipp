from bisect import bisect_left


class PearPacker:
    def __init__(self, d: int):
        self.d = d
        self.tray = []  # sorted; no three pears on it fit together between calls

    def add(self, weight: int) -> list[int]:
        tray = self.tray
        at = bisect_left(tray, weight)
        tray.insert(at, weight)
        # A pack must contain the new pear, so it starts at most two places before it.
        for i in range(max(0, at - 2), min(at, len(tray) - 3) + 1):
            if tray[i + 2] - tray[i] <= self.d:
                pack = tray[i:i + 3]
                del tray[i:i + 3]
                return pack
        return []
