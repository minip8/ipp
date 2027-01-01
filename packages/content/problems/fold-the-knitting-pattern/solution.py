class PatternView:
    def __init__(self, lines: list[str]):
        self.lines = lines
        self.end = {}  # header -> closing line
        self.folded = set()
        stack = []
        for i, line in enumerate(lines):
            if line.endswith("{"):
                stack.append(i)
            elif line.endswith("}"):
                self.end[stack.pop()] = i

    def blocks(self) -> list[list[int]]:
        return [[i + 1, self.end[i] + 1] for i in sorted(self.end)]

    def fold(self, n: int) -> bool:
        i = self._line(n)
        if i not in self.end or i in self.folded:
            return False
        self.folded.add(i)
        return True

    def unfold(self, n: int) -> bool:
        i = self._line(n)
        if i not in self.folded:
            return False
        self.folded.remove(i)
        return True

    def render(self) -> list[str]:
        shown = []
        for number, i in enumerate(self._visible(), 1):
            mark = "|" if i not in self.end else "+" if i in self.folded else "-"
            shown.append(f"{number} {mark} {self.lines[i]}")
        return shown

    def _visible(self):
        i = 0
        while i < len(self.lines):
            yield i
            i = (self.end[i] if i in self.folded else i) + 1

    def _line(self, n):
        """Index of the n-th visible line, or -1."""
        for number, i in enumerate(self._visible(), 1):
            if number == n:
                return i
        return -1
