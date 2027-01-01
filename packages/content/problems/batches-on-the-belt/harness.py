# interview++ test harness for "batches-on-the-belt". Appended after the candidate's code in judged
# runs. Builds read() over the test's batches and returns the candidate's own answer; breaking the
# reading rules raises.
from bisect import bisect_right as _bisect_right


class BatchesCheck:
    def countBatches(self, batches):
        starts, n = [], 0
        for _, jars in batches:
            starts.append(n)
            n += jars
        numbers = [number for number, _ in batches]
        budget = len(batches) * (2 * n.bit_length() + 3)  # bit_length is ceil(log2(n + 1))
        calls = 0
        broken = None

        def read(i):
            nonlocal calls, broken
            calls += 1
            if broken is None:
                if not (isinstance(i, int) and 0 <= i < n):
                    broken = f"read({i}) is outside 0..{n - 1}"
                elif calls > budget:
                    broken = f"read() was called more than {budget} times, the limit for this belt"
            if broken is not None:
                raise RuntimeError(broken)
            return numbers[_bisect_right(starts, i) - 1]

        answer = Solution().countBatches(n, read)
        if broken is not None:  # the candidate caught it
            raise RuntimeError(broken)
        return answer
