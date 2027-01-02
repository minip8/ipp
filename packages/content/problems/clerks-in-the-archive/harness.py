# interview++ test harness for "clerks-in-the-archive". Appended after the candidate's code in judged runs.
# Plays the archives with a simulated clock and returns the candidate's total with the time and the peak it saw.


class ArchiveCheck:
    MAX_TIME = 10**6
    MAX_QUESTIONS = 10**6

    def totalPages(self, minutes, pages, clerks):
        now = questions = peak = 0
        ends = [[] for _ in minutes]
        outer = self

        def pass_time(until):
            nonlocal now, questions
            if until > now:
                now, questions = until, 0
            if now > outer.MAX_TIME:
                raise RuntimeError("a million minutes have passed and the total is not there")

        class Counting:
            def __init__(self, end, result):
                self._end, self._result = end, result

            def isDone(self):
                nonlocal questions
                questions += 1
                if questions > outer.MAX_QUESTIONS:
                    raise RuntimeError("isDone() was called a million times without any time passing")
                return now >= self._end

            def join(self):
                pass_time(self._end)
                return self._result

        def start(archive, box):
            nonlocal peak
            if not (0 <= archive < len(minutes) and 0 <= box < len(minutes[archive])):
                raise ValueError(f"start({archive}, {box}): there is no such box")
            ends[archive] = [e for e in ends[archive] if e > now] + [now + minutes[archive][box]]
            peak = max(peak, len(ends[archive]))
            return Counting(now + minutes[archive][box], pages[archive][box])

        def wait(length):
            if not isinstance(length, int) or length < 1:
                raise ValueError("wait() needs a whole number of minutes, at least 1")
            pass_time(now + length)

        total = Solution().totalPages([len(m) for m in minutes], clerks, start, wait)
        return [total, now, peak]
