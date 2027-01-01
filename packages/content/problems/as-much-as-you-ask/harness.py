# interview++ test harness for "as-much-as-you-ask". Appended after the candidate's code in judged
# runs. Cuts the log into chunks and counts how often the candidate's reader asks for one.


class ReaderCheck:
    def __init__(self, text, times, size):
        log = text * times
        self._fetches = 0

        def fetch():
            start = self._fetches * size
            self._fetches += 1
            return log[start:start + size]

        self._reader = Reader(fetch, size)

    def read(self, n):
        return self._reader.read(n)

    def readMany(self, n, count):
        last = ""
        for _ in range(count):
            last = self._reader.read(n)
        return last

    def fetches(self):
        return self._fetches
