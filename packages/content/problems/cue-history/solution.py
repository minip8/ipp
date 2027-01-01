class CueHistory:
    def __init__(self):
        self.done = []
        self.undone = []

    def run(self, cue: str) -> list[str]:
        self.done.append(cue)
        self.undone.clear()
        return self.done[:]

    def undo(self) -> list[str]:
        if self.done:
            self.undone.append(self.done.pop())
        return self.done[:]

    def redo(self) -> list[str]:
        if self.undone:
            self.done.append(self.undone.pop())
        return self.done[:]
