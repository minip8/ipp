from bisect import bisect_left


class Solution:
    FULL = (1 << 10) - 1
    # Rows from the bottom up; bit c of a row is column c.
    SHAPES = {
        "B": [3, 3], "R": [15], "P": [1, 1, 1, 1], "T": [2, 7],
        "S": [3, 6], "Z": [6, 3], "L": [3, 1, 1], "J": [3, 2, 2],
    }

    def finalHeight(self, drops: str) -> int:
        foam = []  # row number -> foam in the row; a row keeps its number when it moves down
        left = []  # numbers of the rows not cut out, from the bottom up: always ascending
        columns = [[] for _ in range(10)]  # numbers of the rows with foam in this column, ascending
        for shape, column in drops.split():
            piece = [row << int(column) for row in self.SHAPES[shape]]
            bottom = 0
            for c, rows in enumerate(columns):
                empty = next((i for i, row in enumerate(piece) if row >> c & 1), None)
                if empty is None:
                    continue
                while rows and foam[rows[-1]] == self.FULL:
                    rows.pop()
                if rows:
                    bottom = max(bottom, bisect_left(left, rows[-1]) + 1 - empty)
            while len(left) < bottom + len(piece):
                left.append(len(foam))
                foam.append(0)
            touched = left[bottom:bottom + len(piece)]
            for number, row in zip(touched, piece):
                foam[number] |= row
                for c, rows in enumerate(columns):
                    if row >> c & 1:
                        rows.append(number)
            left[bottom:bottom + len(piece)] = [n for n in touched if foam[n] != self.FULL]
        return len(left)
