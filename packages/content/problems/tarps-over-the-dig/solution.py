class TarpPlan:
    def __init__(self, width: int, height: int):
        self.count = [[0] * width for _ in range(height)]  # [y][x] -> tarps over the square
        self.tarps = {}  # id -> (x1, y1, x2, y2)
        self.steps = []  # per step: [(id, its tarp before the step or None)]

    def place(self, id: str, x1: int, y1: int, x2: int, y2: int) -> bool:
        before = self.put(id, (x1, y1, x2, y2))
        self.steps.append([(id, before)])
        return before is not None

    def remove(self, ids: list[str]) -> int:
        step = []
        for id in ids:
            before = self.put(id, None)
            if before:
                step.append((id, before))
        if step:
            self.steps.append(step)
        return len(step)

    def covers(self, x: int, y: int) -> int:
        return self.count[y][x]

    def undo(self) -> bool:
        if not self.steps:
            return False
        for id, before in self.steps.pop():
            self.put(id, before)
        return True

    def put(self, id, rect):
        """Makes `rect` the tarp with this id (None: no tarp) and returns the one before."""
        before = self.tarps.pop(id, None)
        if before:
            self.cover(before, -1)
        if rect:
            self.cover(rect, 1)
            self.tarps[id] = rect
        return before

    def cover(self, rect, by):
        x1, y1, x2, y2 = rect
        for row in self.count[y1:y2]:
            row[x1:x2] = [tarps + by for tarps in row[x1:x2]]
