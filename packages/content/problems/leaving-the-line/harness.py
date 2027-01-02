# interview++ test harness for "leaving-the-line". Appended after the candidate's code in judged runs.
class LineCheck:
    def __init__(self, tickets):
        self.limit = len(tickets) + 1  # no line is longer, even if leave() made a loop
        self.front = Node(0)
        for t in reversed(tickets):
            self.front = Node(t, self.front)

    def _walk(self):
        out, n = [], self.front
        while n is not None and len(out) < self.limit:
            out.append(n)
            n = n.next
        return out

    def leave(self, i):
        before = self._walk()
        if not 0 <= i < len(before) - 1:  # the line is already broken
            return -1
        gone = Solution().leave(before[i])
        for k, n in enumerate(before):
            if n is gone:
                n.ticket = -1
                n.next = None
                return k
        return -1

    def join(self, ticket):
        end = self._walk()[-1]
        self.limit += 1
        end.ticket = ticket
        end.next = Node(0)

    def line(self):
        return [n.ticket for n in self._walk()]
