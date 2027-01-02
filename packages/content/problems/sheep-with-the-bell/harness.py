# interview++ test harness for "sheep-with-the-bell". Appended after the candidate's code in judged
# runs. Plays one search for each given post and returns the candidate's answers; breaking the
# listening rules raises.


class _IppFog:
    def __init__(self, n, post):
        self.n, self.post = n, post
        self.budget = (n + 1).bit_length() + 2  # floor(log2(n + 1)) + 3
        self.calls = 0
        self.last = None
        self.broken = None

    def listen(self, x):
        if self.broken is None:
            self.calls += 1
            if not isinstance(x, int):
                self.broken = f"listen({x!r}): the place must be a whole number"
            elif abs(x) > 10**10:
                self.broken = f"listen({x}) is too far away"
            elif self.calls > self.budget:
                self.broken = f"listen() was called more than {self.budget} times, the limit for n = {self.n}"
        if self.broken is not None:
            raise RuntimeError(self.broken)
        now = abs(x - self.post)
        before = now if self.last is None else self.last
        self.last = now
        return (now < before) - (now > before)


class SheepCheck:
    def findSheep(self, n, sheep):
        answers = []
        for post in sheep:
            fog = _IppFog(n, post)
            answers.append(Solution().findSheep(n, fog.listen))
            if fog.broken is not None:  # the candidate caught it
                raise RuntimeError(fog.broken)
        return answers
