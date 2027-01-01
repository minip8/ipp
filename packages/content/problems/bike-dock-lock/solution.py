class DockLock:
    NEXT = {
        ("EMPTY", "insert"): "LOCKING",
        ("LOCKING", "bolt_in"): "LOCKED",
        ("LOCKING", "remove"): "EMPTY",
        ("LOCKED", "unlock"): "UNLOCKING",
        ("LOCKED", "remove"): "FAULT",
        ("UNLOCKING", "bolt_out"): "RELEASED",
        ("UNLOCKING", "remove"): "FAULT",
        ("RELEASED", "remove"): "EMPTY",
        ("FAULT", "reset"): "EMPTY",
        ("EMPTY", "tamper"): "FAULT",
        ("LOCKING", "tamper"): "FAULT",
        ("LOCKED", "tamper"): "FAULT",
        ("UNLOCKING", "tamper"): "FAULT",
        ("RELEASED", "tamper"): "FAULT",
    }

    def __init__(self, move: int, grace: int):
        self.timeouts = {"LOCKING": (move, "UNLOCKING"), "UNLOCKING": (move, "FAULT"), "RELEASED": (grace, "LOCKING")}
        self.current = "EMPTY"
        self.entered = 0
        self.changes = []

    def _enter(self, state: str, time: int) -> None:
        self.current = state
        self.entered = time
        self.changes.append(f"{time} {state}")

    def _advance(self, time: int) -> None:
        while self.current in self.timeouts:
            delay, after = self.timeouts[self.current]
            if self.entered + delay > time:
                break
            self._enter(after, self.entered + delay)

    def handle(self, time: int, event: str) -> bool:
        self._advance(time)
        after = self.NEXT.get((self.current, event))
        if after is None:
            return False
        self._enter(after, time)
        return True

    def state(self, time: int) -> str:
        self._advance(time)
        return self.current

    def history(self) -> list[str]:
        return list(self.changes)
