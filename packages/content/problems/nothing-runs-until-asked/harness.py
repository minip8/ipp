# interview++ test harness for "nothing-runs-until-asked". Appended after the candidate's code in
# judged runs. Keeps the candidate's queries by number, and counts passes, rows and calls.


class _IppTable:
    def __init__(self, rows, times):
        self.rows, self.times = rows, times
        self.passes = self.read = self.calls = 0

    def __iter__(self):
        self.passes += 1  # a generator: runs when the first row is asked for
        for _ in range(self.times):
            for row in self.rows:
                self.read += 1
                yield list(row)


class QueryCheck:
    def __init__(self, rows, times):
        self._table = _IppTable(rows, times)
        self._queries = [Query(self._table)]

    def step(self, id, text):
        query, table = self._queries[id], self._table
        kind, *words = text.split()
        if kind == "limit":
            made = query.limit(int(words[0]))
        elif kind == "where":
            column, op, x = int(words[0]), words[1], int(words[2])

            def test(row):
                table.calls += 1
                v = row[column]
                return v < x if op == "<" else v > x if op == ">" else v == x

            made = query.where(test)
        else:
            columns = [int(w) for w in words]

            def change(row):
                table.calls += 1
                return [row[c] for c in columns]

            made = query.select(change)
        if not isinstance(made, Query):
            raise TypeError(f"{kind}() did not return a Query")
        self._queries.append(made)
        return len(self._queries) - 1

    def rows(self, id):
        def add(rows, row):
            rows.append(row)
            return rows

        return self._queries[id].fold([], add)

    def group(self, id, keyColumn, valueColumn):
        groups = self._queries[id].group(lambda row: row[keyColumn], lambda row: row[valueColumn])
        return [[key, *groups[key]] for key in sorted(groups)]

    def totals(self, id):
        sums = totals(self._queries[id])
        return [[customer, sums[customer]] for customer in sorted(sums)]

    def cancelled(self, id, n):
        return cancelled(self._queries[id], n)

    def work(self):
        table = self._table
        out = [table.passes, table.read, table.calls]
        table.passes = table.read = table.calls = 0
        return out
