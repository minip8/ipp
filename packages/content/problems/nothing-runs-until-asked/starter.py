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

    def _pass(self, row: Row) -> Row | None:
        """Takes the row through the steps. Returns None if it was dropped on the way."""
        for kind, fn in self._steps:
            if kind == "select":
                row = fn(row)
            elif not fn(row):
                return None
        return row

    def _run(self, visit: Callable[[Row], None]) -> None:
        for row in self._table:
            row = self._pass(row)
            if row is not None:
                visit(row)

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

    # ---- to do ----

    def limit(self, n: int) -> "Query":
        return self

    def group(self, key_of: Callable[[Row], int], value_of: Callable[[Row], int]) -> dict[int, list[int]]:
        return {}


# ---- to do: rows are [order, customer, amount, cancelled] ----


def totals(orders: Query) -> dict[int, int]:
    return {}


def cancelled(orders: Query, n: int) -> list[int]:
    return []
