from collections import OrderedDict


class CopyShop:
    def __init__(self, copiers: int):
        self.lines = [OrderedDict() for _ in range(copiers)]  # customer -> [wanted, printed], front first
        self.where = {}  # customer -> line

    def join(self, copier: int, customer: int, pages: int) -> None:
        self.lines[copier][customer] = [pages, 0]
        self.where[customer] = self.lines[copier]

    def change(self, customer: int, pages: int) -> bool:
        line = self.where.get(customer)
        if line is None:
            return False
        order = line[customer]
        if pages > order[0]:
            line.move_to_end(customer)
        order[0] = pages
        if order[1] < pages:
            return False
        del line[customer], self.where[customer]
        return True

    def run(self, copier: int, pages: int) -> list[int]:
        line = self.lines[copier]
        gone = []
        while pages and line:
            customer = next(iter(line))
            order = line[customer]
            step = min(pages, order[0] - order[1])
            pages -= step
            order[1] += step
            if order[0] == order[1]:
                del line[customer], self.where[customer]
                gone.append(customer)
        return gone

    def runAll(self) -> list[int]:
        gone = []
        for copier, line in enumerate(self.lines):
            if line:
                gone += self.run(copier, 1)
        return gone
