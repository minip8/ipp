# interview++ test harness for "leak-in-the-ducts". Appended after the candidate's code in judged
# runs. Moves the crawler over the test's map and returns the candidate's own answer together with
# the cell where the crawler ended; breaking the rules raises.


class DuctCheck:
    def findLeak(self, ducts, start):
        r, c = start
        calls = 0
        broken = None

        def move(d):
            nonlocal r, c, calls, broken
            calls += 1
            if broken is None:
                if d not in ("U", "D", "L", "R"):
                    broken = f"move({d!r}): the direction must be 'U', 'D', 'L' or 'R'"
                elif calls > 5000:
                    broken = "move() was called more than 5000 times"
            if broken is not None:
                raise RuntimeError(broken)
            nr = r + (d == "D") - (d == "U")
            nc = c + (d == "R") - (d == "L")
            if not (0 <= nr < len(ducts) and 0 <= nc < len(ducts[0])) or ducts[nr][nc] == "#":
                return False
            r, c = nr, nc
            return True

        def atLeak():
            return ducts[r][c] == "X"

        found = Solution().findLeak(move, atLeak)
        if broken is not None:  # the candidate caught it
            raise RuntimeError(broken)
        return [1 if found else 0, r, c]
