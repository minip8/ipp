class MenuScreen:
    def __init__(self):
        # A circular doubly linked list. 0 is a sentinel in front of the first dish.
        self.after = {0: 0}
        self.before = {0: 0}
        self.cursor = 0  # the dish shown last, or the one before it if that was removed

    def add(self, dish: int) -> None:
        if dish in self.after:
            return
        last = self.before[0]
        self.after[last] = dish
        self.before[dish] = last
        self.after[dish] = 0
        self.before[0] = dish

    def remove(self, dish: int) -> None:
        if dish not in self.after:
            return
        before, after = self.before.pop(dish), self.after.pop(dish)
        self.after[before] = after
        self.before[after] = before
        if self.cursor == dish:
            self.cursor = before

    def next(self) -> int:
        dish = self.after[self.cursor] or self.after[0]
        if not dish:
            return -1
        self.cursor = dish
        return dish
