from typing import Callable, Iterable

Row = list[int]


class Query:
    def __init__(self, table: Iterable[Row], steps: tuple = ()):
        self._table = table  # each loop over it is a new pass
        self._steps = steps

    def _with(self, kind: str, arg) -> "Query":
        return Query(self._table, self._steps + ((kind, arg),))

    def where(self, test: Callable[[Row], bool]) -> "Query":
        return self._with("where", test)

    def select(self, change: Callable[[Row], Row]) -> "Query":
        return self._with("select", change)

    def _pass(self, row: Row, left: list[int]) -> Row | None:
        """Takes the row through the steps. Returns None if it was dropped on the way.
        left[i] is how many rows may still pass step i, if that is a limit."""
        for i, (kind, arg) in enumerate(self._steps):
            if kind == "select":
                row = arg(row)
            elif kind == "limit":
                left[i] -= 1
            elif not arg(row):
                return None
        return row

    def _run(self, visit: Callable[[Row], None]) -> None:
        left = [arg if kind == "limit" else -1 for kind, arg in self._steps]
        if 0 in left:
            return
        for row in self._table:
            row = self._pass(row, left)
            if row is not None:
                visit(row)
            if 0 in left:
                return

    def mapping(self, key_of: Callable[[Row], int], value_of: Callable[[Row], int]) -> dict:
        """A dict from key_of(row) to value_of(row)."""
        result = {}

        def visit(row):
            result[key_of(row)] = value_of(row)

        self._run(visit)
        return result

    def fold(self, start, step: Callable):
        """result = step(result, row) for every row, beginning with start."""
        result = start

        def visit(row):
            nonlocal result
            result = step(result, row)

        self._run(visit)
        return result

    def limit(self, n: int) -> "Query":
        return self._with("limit", n)

    def group(self, key_of: Callable[[Row], int], value_of: Callable[[Row], int]) -> dict[int, list[int]]:
        def add(groups, row):
            groups.setdefault(key_of(row), []).append(value_of(row))
            return groups

        return self.fold({}, add)


def totals(orders: Query) -> dict[int, int]:
    def add(sums, row):
        sums[row[1]] = sums.get(row[1], 0) + row[2]
        return sums

    return orders.where(lambda row: row[3] == 0).fold({}, add)


def cancelled(orders: Query, n: int) -> list[int]:
    def add(found, row):
        found.append(row[0])
        return found

    return orders.where(lambda row: row[3] == 1).limit(n).fold([], add)
