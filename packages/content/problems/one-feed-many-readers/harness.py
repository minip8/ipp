# interview++ test harness for "one-feed-many-readers". Appended after the candidate's code in
# judged runs. Plays the feed, counts how often it is asked and how many of its values exist.


class Value:
    __slots__ = ("number", "_check")

    def __init__(self, number, check):
        self.number = number
        self._check = check
        check._held += 1

    def __del__(self):
        self._check._held -= 1

    def __repr__(self):
        return f"Value({self.number})"


class _Feed:
    def __init__(self, values, times, check):
        self._values = values
        self._left = len(values) * times
        self._at = 0
        self._check = check

    def __iter__(self):
        return self

    def __next__(self):
        self._check._pulls += 1
        if self._at == self._left:
            raise StopIteration
        number = self._values[self._at % len(self._values)]
        self._at += 1
        return Value(number, self._check)


class FanOutCheck:
    def __init__(self, values, times, n):
        self._pulls = 0
        self._held = 0
        self._readers = list(fanOut(_Feed(values, times, self), n))
        if len(self._readers) != n:
            raise ValueError(f"fanOut() returned {len(self._readers)} readers instead of {n}")

    def read(self, reader):
        try:
            return next(self._readers[reader]).number
        except StopIteration:
            return -1

    def readMany(self, reader, count):
        r = self._readers[reader]
        total = 0
        try:
            for _ in range(count):
                total += next(r).number
        except StopIteration:
            pass
        return total

    def pulls(self):
        return self._pulls

    def held(self):
        return self._held
