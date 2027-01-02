# interview++ test harness for "a-clock-in-two-halves". Appended after the candidate's code in judged
# runs. Simulates the counter; it moves only when a register is read.
class ClockCheck:
    def timeOutsideCall(self, high, low, ticks):
        start = now = (high << 32) + low
        reads = 0

        def read():
            nonlocal now, reads
            reads += 1
            if reads > 20:
                raise RuntimeError("more than 20 reads of a register in one call")
            now += ticks[reads - 1] if reads <= len(ticks) else 1
            return now

        got = Solution().readTime(lambda: read() >> 32, lambda: read() & 0xFFFFFFFF)
        if reads > 20:
            raise RuntimeError("more than 20 reads of a register in one call")
        if not isinstance(got, int):
            return None
        return min(got - start, 0) or max(got - now, 0)
