class Sheet:
    def __init__(self):
        self.values = {}
        self.formulas = {}  # cell -> (constant, input cells); a cell used twice is listed twice
        self.used_by = {}

    def _affected(self, cell):
        """The cell and everything that depends on it, every cell after its inputs."""
        order, seen = [], {cell}
        stack = [(cell, iter(self.used_by.get(cell, ())))]
        while stack:
            current, users = stack[-1]
            for user in users:
                if user not in seen:
                    seen.add(user)
                    stack.append((user, iter(self.used_by.get(user, ()))))
                    break
            else:
                order.append(current)
                stack.pop()
        return order[::-1], seen

    def _write(self, cell, constant, inputs):
        order, affected = self._affected(cell)
        if any(i in affected for i in inputs):
            return False
        for i in self.formulas.get(cell, (0, ()))[1]:
            self.used_by[i].discard(cell)
        for i in inputs:
            self.used_by.setdefault(i, set()).add(cell)
        self.formulas[cell] = (constant, inputs)
        for c in order:
            constant, inputs = self.formulas[c]
            self.values[c] = constant + sum(self.values.get(i, 0) for i in inputs)
        return True

    def setNumber(self, cell: str, value: int) -> None:
        self._write(cell, value, [])

    def setFormula(self, cell: str, terms: list[str]) -> bool:
        inputs = [t for t in terms if t[0].isalpha()]
        return self._write(cell, sum(int(t) for t in terms if not t[0].isalpha()), inputs)

    def get(self, cell: str) -> int:
        return self.values.get(cell, 0)
