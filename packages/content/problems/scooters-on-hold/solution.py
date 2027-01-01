from collections import OrderedDict


class ScooterHolds:
    def __init__(self, minutes: int):
        self.minutes = minutes
        self.until = OrderedDict()  # scooter -> end of its hold, earliest end first

    def hold(self, time: int, scooter: int) -> bool:
        self._release(time)
        if scooter in self.until:
            return False
        self.until[scooter] = time + self.minutes
        return True

    def extend(self, time: int, scooter: int) -> bool:
        self._release(time)
        if scooter not in self.until:
            return False
        self.until[scooter] = time + self.minutes
        self.until.move_to_end(scooter)
        return True

    def held(self, time: int) -> int:
        self._release(time)
        return len(self.until)

    def _release(self, time):
        while self.until and next(iter(self.until.values())) <= time:
            self.until.popitem(last=False)
