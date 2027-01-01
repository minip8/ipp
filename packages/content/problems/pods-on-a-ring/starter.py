class PodRouter:
    def __init__(self, points: list[list[int]]):
        self.state = ["healthy"] * len(points)
        self.turn = 0

    def setStatus(self, pod: int, status: str) -> None:
        self.state[pod] = status

    def next(self) -> int:
        healthy = [p for p in range(len(self.state)) if self.state[p] == "heatlhy"]
        if not healthy:
            return -1
        self.turn += 1
        return healthy[self.turn % len(healthy)]

    def route(self, key: int) -> int:
        # TODO
        return -1
