class Node:
    def __init__(self, kind: str, words: list[str], below: list["Node"], columns: set[str]):
        self.kind = kind
        self.words = words  # what follows the kind
        self.below = below
        self.columns = columns  # of the rows this node gives


class Solution:
    def improve(self, tables: list[str], plan: list[str]) -> list[str]:
        self.tables = {}
        for table in tables:
            name, *columns = table.split()
            self.tables[name] = columns
        self.answer = []
        top = self._parse(iter(plan))
        self._write(top, [], top.columns)
        return self.answer

    def _parse(self, lines) -> Node:
        kind, *words = next(lines).split()
        if kind == "scan":
            return Node(kind, words, [], set(self.tables[words[0]]))
        below = [self._parse(lines) for _ in range(2 if kind == "join" else 1)]
        columns = set(words) if kind == "project" else set().union(*(b.columns for b in below))
        return Node(kind, words, below, columns)

    def _place(self, conditions: list, needed: set[str]) -> set[str]:
        """Writes the filter for these conditions; returns the columns needed below it."""
        if not conditions:
            return needed
        self.answer.append("filter " + " and ".join(text for text, _ in conditions))
        return needed.union(*(columns for _, columns in conditions))

    def _write(self, node: Node, pending: list, needed: set[str]) -> None:
        """Writes the new plan of this subtree. pending: (text, columns) of the conditions from above."""
        words = node.words
        if node.kind == "filter":
            own = []
            for i in range(0, len(words), 4):
                left, _, right = condition = words[i : i + 3]
                own.append((" ".join(condition), {left} if right.isdigit() else {left, right}))
            self._write(node.below[0], pending + own, needed)
        elif node.kind == "project":
            kept = [c for c in words if c in needed]
            self.answer.append("project " + " ".join(kept))
            self._write(node.below[0], pending, set(kept))
        elif node.kind == "scan":
            needed = self._place(pending, needed)
            self.answer.append(" ".join(["scan", words[0]] + [c for c in self.tables[words[0]] if c in needed]))
        else:
            left, right = node.below
            stay, down_left, down_right = [], [], []
            for condition in pending:
                if condition[1] <= left.columns:
                    down_left.append(condition)
                elif condition[1] <= right.columns:
                    down_right.append(condition)
                else:
                    stay.append(condition)
            needed = self._place(stay, needed) | set(words)
            self.answer.append("join " + " ".join(words))
            self._write(left, down_left, needed & left.columns)
            self._write(right, down_right, needed & right.columns)
