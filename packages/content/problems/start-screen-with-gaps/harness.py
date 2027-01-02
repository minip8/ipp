# interview++ test harness for "start-screen-with-gaps". Appended after the candidate's code in judged runs.
# Plays the services with a simulated clock and returns the candidate's screen with the requests it made.


class ScreenCheck:
    MAX_CALLS = 10**5

    def startScreen(self, login, replies):
        lines = [r.split(" ") for r in replies]
        outer = self

        class Services:
            def __init__(self):
                self._now = self._calls = self._tickets = 0
                self._coming = []  # (time, ticket, status, fields)
                self._log = []

            def _count(self):
                self._calls += 1
                if self._calls > outer.MAX_CALLS:
                    raise RuntimeError(f"net was called more than {outer.MAX_CALLS} times")

            def now(self):
                return self._now

            def send(self, service, key):
                self._count()
                if service not in ("member", "card", "pool"):
                    raise ValueError(f"there is no service {service!r}")
                self._tickets += 1
                self._log.append((self._now, service, str(key)))
                line = next((x for x in lines if x[0] == service), None)
                if line is not None:
                    lines.remove(line)
                    fields = dict(f.split("=") for f in line[3:])
                    self._coming.append((self._now + int(line[1]), self._tickets, int(line[2]), fields))
                return self._tickets

            def receive(self, until):
                self._count()
                first = min(self._coming, key=lambda r: r[:2], default=None)
                if first is None or first[0] > until:
                    self._now = max(self._now, until)
                    return None
                self._coming.remove(first)
                self._now = max(self._now, first[0])
                return first[1:]

        net = Services()
        screen = Solution().startScreen(login, net)
        return (sorted(f"{k}={v}" for k, v in screen.items()) + [f"ready at {net._now}"]
                + [f"{service}({key}) at {time}" for time, service, key in sorted(net._log)])
