import operator


class Table:
    COMPARE = {"=": operator.eq, "!=": operator.ne, "<": operator.lt, ">": operator.gt}

    def __init__(self, columns: list[str]):
        self.columns = columns
        self.rows = {}  # id -> {column: value}
        self.index = {c: {} for c in columns}  # column -> value -> row ids

    def set(self, row: int, column: str, value: str) -> None:
        if row not in self.rows:
            self.rows[row] = dict.fromkeys(self.columns, "")
            for values in self.index.values():
                values.setdefault("", set()).add(row)
        cells = self.rows[row]
        self.index[column][cells[column]].discard(row)
        self.index[column].setdefault(value, set()).add(row)
        cells[column] = value

    def select(self, conditions: list[list[str]], orderBy: str, descending: bool) -> list[int]:
        exact = [self.index[column].get(value, ()) for column, op, value in conditions if op == "="]
        candidates = min(exact, key=len) if exact else self.rows
        tests = [(column, self.COMPARE[op], value) for column, op, value in conditions]
        found = []
        for row in candidates:
            cells = self.rows[row]
            if all(compare(cells[column], value) for column, compare, value in tests):
                found.append(row)
        found.sort()
        # Stable, also with reverse=True: equal values keep ascending ids.
        found.sort(key=lambda row: self.rows[row][orderBy], reverse=descending)
        return found
