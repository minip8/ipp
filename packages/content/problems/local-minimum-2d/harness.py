# interview++ test harness for "local-minimum-2d". Appended after the candidate's code in judged
# runs. Builds at() over the test's grid and returns the candidate's own answer; breaking the
# reading rules raises. Each test has a single local minimum, so the judge can compare directly.


class GridMinimumCheck:
    def findLocalMinimum(self, grid):
        rows, cols = len(grid), len(grid[0])
        m = max(rows, cols)
        budget = (m + 2) * (m.bit_length() + 1)  # (m + 2) * (ceil(log2(m + 1)) + 1)
        size = f"{rows} x {cols} grid"
        calls = 0
        broken = None

        def at(r, c):
            nonlocal calls, broken
            calls += 1
            if broken is None:
                if not (isinstance(r, int) and isinstance(c, int) and 0 <= r < rows and 0 <= c < cols):
                    broken = f"at({r}, {c}) is outside the {size}"
                elif calls > budget:
                    broken = f"at() was called more than {budget} times, the limit for a {size}"
            if broken is not None:
                raise RuntimeError(broken)
            return grid[r][c]

        answer = Solution().findLocalMinimum(rows, cols, at)
        if broken is not None:  # the candidate caught it
            raise RuntimeError(broken)
        return answer
