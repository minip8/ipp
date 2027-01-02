# interview++ test harness for "pages-with-good-manners". Appended after the candidate's code in judged runs.
# Plays the server with a simulated clock and returns the candidate's rows with the times of its requests.


class NurseryCheck:
    MAX_REQUESTS = 2000

    def fetchRows(self, perSecond, took, pages, trouble):
        outer = self

        class Server:
            def __init__(self):
                self._now = 0
                self._left = [list(t) for t in trouble]
                self._log = []

            def now(self):
                return self._now

            def sleep(self, ms):
                if not isinstance(ms, int) or ms < 0:
                    raise ValueError("sleep() needs a whole number of ms, at least 0")
                self._now += ms

            def get(self, page):
                if len(self._log) >= outer.MAX_REQUESTS:
                    raise RuntimeError(f"get() was called more than {outer.MAX_REQUESTS} times")
                self._log.append(f"{page} at {self._now}")
                self._now += took
                failure = next((t for t in self._left if t[0] == page), None)
                if failure is not None:
                    self._left.remove(failure)
                    return Reply(failure[1], failure[2], [], False)
                if not isinstance(page, int) or not 1 <= page <= len(pages):
                    return Reply(404, 0, [], False)
                return Reply(200, 0, [outer._delivery(d) for d in pages[page - 1]], page == len(pages))

        server = Server()
        rows = Solution().fetchRows(perSecond, server)
        return [rows, server._log + [f"end at {server._now}"]]

    @staticmethod
    def _delivery(text):
        time, number, *items = text.split(" ")
        pairs = [i.split(":") for i in items]
        return Delivery(int(time), int(number), [(plant, int(count)) for plant, count in pairs])
