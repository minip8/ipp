# interview++ test harness for "roll-call-by-runner". Appended after the candidate's code in judged runs.
# Plays the runners with a simulated clock and returns what camp 0 reported.
import heapq as _ipp_heapq


class _IppWorld:
    MAX_EVENTS = 300000
    MAX_TIME = 5_000_000
    AFTER = 3000  # minutes to go on after the last answer, to see a second report

    def __init__(self, parents, minutes, seed):
        self.parents, self.minutes, self.seed = parents, minutes, seed
        self.now = self.made = self.texts = 0
        self.events = []
        self.reports = []
        self.lost_in_a_row = {}
        children = [[] for _ in parents]
        for i in range(1, len(parents)):
            children[parents[i]].append(i)
        self.camps = [Camp(i, parents[i], list(children[i]), self.sender(i), self.reminder(i), self.reporter(i))
                      for i in range(len(parents))]

    def random(self, n):
        self.seed = (self.seed * 1103515245 + 12345) % 2**31
        return (self.seed >> 16) % n

    def add(self, delay, call, *args, wake=False):
        # In one minute, reminders come after the runners.
        self.made += 1
        _ipp_heapq.heappush(self.events, (self.now + delay, wake, self.made, call, args))

    def sender(self, me):
        def send(to, text):
            if not (isinstance(to, int) and 0 <= to < len(self.parents)
                    and (self.parents[me] == to or self.parents[to] == me)):
                raise ValueError(f"camp {me} cannot send a runner to {to}")
            if not isinstance(text, str):
                raise TypeError("send() needs a str as its text")
            self.texts += 1
            if self.seed is None:
                self.add(self.minutes[max(me, to)], self.camps[to].receive, me, text)
                return
            row = self.lost_in_a_row.get((me, to), 0)
            if row < 3 and self.random(10) < 4:
                self.lost_in_a_row[me, to] = row + 1
                return
            self.lost_in_a_row[me, to] = 0
            self.add(1 + self.random(10), self.camps[to].receive, me, text)
            if self.random(10) < 3:
                self.add(1 + self.random(10), self.camps[to].receive, me, text)
        return send

    def reminder(self, me):
        def remind(minutes):
            if not isinstance(minutes, int) or minutes < 1:
                raise ValueError("remind() needs a whole number of minutes, at least 1")
            self.add(minutes, self.camps[me].wake, wake=True)
        return remind

    def reporter(self, me):
        def report(question, answer):
            if me != 0:
                raise ValueError(f"camp {me} called report(), which only camp 0 may do")
            self.reports.append((str(question), str(answer), self.now))
        return report

    def run(self, questions):
        for i, q in enumerate(questions):
            self.add(3 * i, self.camps[0].ask, q)
        end = None
        for _ in range(self.MAX_EVENTS):
            if not self.events or self.events[0][0] > (self.MAX_TIME if end is None else end):
                break
            self.now, _wake, _n, call, args = _ipp_heapq.heappop(self.events)
            call(*args)
            if end is None and {r[0] for r in self.reports} >= set(questions):
                end = self.now + self.AFTER


class RunnerCheck:
    def __init__(self, parents, minutes):
        self.parents, self.minutes = parents, minutes

    def calm(self, question):
        world = _IppWorld(self.parents, self.minutes, None)
        world.run([question])
        return [f"{q}: {a} at minute {t}" for q, a, t in world.reports] + [f"{world.texts} texts"]

    def rough(self, questions, seed):
        world = _IppWorld(self.parents, self.minutes, seed)
        world.run(questions)
        return sorted(f"{q}: {a}" for q, a, _ in world.reports)
