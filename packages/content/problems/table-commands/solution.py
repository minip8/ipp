import operator


class Solution:
    OPS = {"=": operator.eq, "!=": operator.ne, "<": operator.lt, "<=": operator.le, ">": operator.gt, ">=": operator.ge}

    def run(self, commands: list[list[str]]) -> list[list[list[int]]]:
        self.tables = {}  # name -> (column name -> position, rows)
        out = []
        for kind, name, *rest in commands:
            if kind == "create":
                self.create(name, rest)
            elif kind == "insert":
                self.insert(name, rest)
            else:
                out.append(self.select(name, rest))
        return out

    def create(self, name, columns):
        if name not in self.tables and columns and len(set(columns)) == len(columns):
            self.tables[name] = ({c: i for i, c in enumerate(columns)}, [])

    def insert(self, name, words):
        if name not in self.tables:
            return
        columns, rows = self.tables[name]
        values = [self.number(w) for w in words]
        if len(values) == len(columns) and None not in values:
            rows.append(values)

    def select(self, name, words):
        if name not in self.tables:
            return []
        columns, rows = self.tables[name]
        conditions = self.parse(columns, words)
        if conditions is None:
            return []
        return [row for row in rows if all(op(row[at], value) for at, op, value in conditions)]

    def parse(self, columns, words):
        """The conditions as (position, operator, number), or None if the words are not valid."""
        if len(words) % 4:
            return None
        conditions = []
        for i in range(0, len(words), 4):
            joiner, column, op, word = words[i:i + 4]
            value = self.number(word)
            if joiner != ("and" if i else "where") or column not in columns or op not in self.OPS or value is None:
                return None
            conditions.append((columns[column], self.OPS[op], value))
        return conditions

    def number(self, word):
        digits = word[1:] if word[0] == "-" else word
        return int(word) if digits.isdigit() else None
