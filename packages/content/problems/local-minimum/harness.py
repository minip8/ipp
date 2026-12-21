# interview++ test harness for "local-minimum". Appended after the candidate's code in judged runs.
# Builds at() over the test's array, counts the candidate's probes and checks the answer.


class LocalMinimumCheck:
    def check(self, nums):
        n = len(nums)
        budget = 3 * n.bit_length() + 3  # 3 * ceil(log2(n + 1)) + 3
        state = {"probes": 0, "outside": None}

        def at(i):
            state["probes"] += 1
            if not (isinstance(i, int) and 0 <= i < n):
                if state["outside"] is None:
                    state["outside"] = i
                return 0
            return nums[i]

        i = Solution().findLocalMinimum(n, at)
        if state["outside"] is not None:
            return f"read at({state['outside']}), outside 0..{n - 1}"
        if state["probes"] > budget:
            return f"used {state['probes']} probes; at most {budget} are allowed for n = {n}"
        if not (isinstance(i, int) and 0 <= i < n):
            return f"returned {i}, outside 0..{n - 1}"
        if (i > 0 and nums[i] > nums[i - 1]) or (i < n - 1 and nums[i] > nums[i + 1]):
            return f"index {i} is not a local minimum"
        return "ok"
