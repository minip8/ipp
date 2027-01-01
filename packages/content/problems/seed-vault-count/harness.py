# interview++ test harness for "seed-vault-count". Appended after the candidate's code in judged runs.
# Builds peek() over the test's drawers and returns the candidate's own answer; a bad address raises.


class SeedVaultCheck:
    def countSeeds(self, levels, drawers):
        sizes = tuple(levels)
        broken = None

        def peek(address):
            nonlocal broken
            if broken is None:
                if not isinstance(address, (list, tuple)):
                    broken = "peek() takes a list of numbers"
                elif len(address) != len(sizes):
                    broken = f"peek({list(address)}): an address has {len(sizes)} numbers here"
            if broken is not None:
                raise RuntimeError(broken)
            at = 0
            for i, size in zip(address, sizes):
                if not (isinstance(i, int) and 0 <= i < size):
                    broken = f"peek({list(address)}): there is no such drawer"
                    raise RuntimeError(broken)
                at = at * size + i
            return drawers[at]

        answer = Solution().countSeeds(list(levels), peek)
        if broken is not None:  # the candidate caught it
            raise RuntimeError(broken)
        return answer
