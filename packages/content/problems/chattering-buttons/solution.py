class ButtonPanel:
    def __init__(self, steady: int, hold: int):
        self.steady = steady
        self.hold = hold
        self.now = 0  # number of readings so far
        self.down = [False] * 8
        self.against = [0] * 8  # readings in a row that disagree with the state
        self.held_at = [0] * 8  # the reading at which a button that is down becomes held

    def sample(self, levels: int) -> list[int]:
        self.now += 1
        pressed = released = held = 0
        for b in range(8):
            closed = bool(levels >> b & 1)
            self.against[b] = self.against[b] + 1 if closed != self.down[b] else 0
            if self.against[b] == self.steady:
                self.against[b] = 0
                self.down[b] = closed
                if closed:
                    pressed |= 1 << b
                    self.held_at[b] = self.now + self.hold
                else:
                    released |= 1 << b
            elif self.down[b] and self.now == self.held_at[b]:
                held |= 1 << b
        return [pressed, released, held]
