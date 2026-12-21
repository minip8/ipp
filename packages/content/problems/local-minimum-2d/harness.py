# interview++ test harness for "local-minimum-2d". Appended after the candidate's code in judged
# runs. Builds at() over the test's grid, counts the candidate's probes and checks the answer.


class GridMinimumCheck:
    def check(self, grid):
        rows, cols = len(grid), len(grid[0])
        m = max(rows, cols)
        budget = (m + 2) * (m.bit_length() + 1)  # (m + 2) * (ceil(log2(m + 1)) + 1)
        state = {"probes": 0, "outside": None}

        def inside(r, c):
            return isinstance(r, int) and isinstance(c, int) and 0 <= r < rows and 0 <= c < cols

        def at(r, c):
            state["probes"] += 1
            if not inside(r, c):
                if state["outside"] is None:
                    state["outside"] = f"{r}, {c}"
                return 0
            return grid[r][c]

        p = Solution().findLocalMinimum(rows, cols, at)
        size = f"{rows} x {cols}"
        if state["outside"] is not None:
            return f"read at({state['outside']}), outside the {size} grid"
        if state["probes"] > budget:
            return f"used {state['probes']} probes; at most {budget} are allowed for a {size} grid"
        p = list(p) if isinstance(p, (list, tuple)) else [p]
        if len(p) != 2:
            return f"returned {len(p)} numbers, not [r, c]"
        r, c = p
        if not inside(r, c):
            return f"returned [{r}, {c}], outside the grid"
        for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            if inside(r + dr, c + dc) and grid[r + dr][c + dc] < grid[r][c]:
                return f"cell [{r}, {c}] is not a local minimum"
        return "ok"
