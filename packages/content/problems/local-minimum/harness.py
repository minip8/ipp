# interview++ test harness for "local-minimum". Appended after the candidate's code in judged runs.
# Builds at() over the test's array and returns the candidate's own answer; breaking the reading
# rules raises. Each test has a single local minimum, so the judge can compare answers directly.


class LocalMinimumCheck:
    def findLocalMinimum(self, nums):
        n = len(nums)
        budget = 3 * n.bit_length() + 3  # 3 * ceil(log2(n + 1)) + 3
        calls = 0
        broken = None

        def at(i):
            nonlocal calls, broken
            calls += 1
            if broken is None:
                if not (isinstance(i, int) and 0 <= i < n):
                    broken = f"at({i}) is outside 0..{n - 1}"
                elif calls > budget:
                    broken = f"at() was called more than {budget} times, the limit for n = {n}"
            if broken is not None:
                raise RuntimeError(broken)
            return nums[i]

        answer = Solution().findLocalMinimum(n, at)
        if broken is not None:  # the candidate caught it
            raise RuntimeError(broken)
        return answer
