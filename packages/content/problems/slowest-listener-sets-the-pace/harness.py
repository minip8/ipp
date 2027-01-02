# interview++ test harness for "slowest-listener-sets-the-pace". Appended after the candidate's code in judged runs.
# Calls the candidate's ring, also from real threads, and returns what the listeners got.
import sys
import threading
import time as _ipp_time  # the candidate may have `from time import time`


def _ipp_idle(tries):
    """Lets others run. Threads that only yield while they wait starve the others on one processor."""
    _ipp_time.sleep(0 if tries < 3 else 0.0002)


class RingCheck:
    def __init__(self, capacity, readers):
        self.capacity = capacity
        self.readers = readers
        self.ring = BroadcastRing(capacity, readers)

    def publish(self, item):
        return self.ring.tryPublish(item)

    def read(self, reader):
        item = self.ring.tryRead(reader)
        return -1 if item is None else item

    def waiting(self, reader):
        return self.ring.waiting(reader)

    def leave(self, reader):
        self.ring.leave(reader)

    def transfer(self, items, leaveAfter):
        sys.setswitchinterval(1e-5)  # switch often, so that a race shows
        ring = BroadcastRing(self.capacity, self.readers)
        over = False
        errors = []
        right = [0] * self.readers

        def listen(r):
            wanted = leaveAfter if r == 0 and leaveAfter >= 0 else items
            got = tries = 0
            while got < wanted:
                last = over  # read before the ring, so that nothing published is overlooked
                item = ring.tryRead(r)
                if item is not None:
                    right[r] += item == got
                    got += 1
                    tries = 0
                elif last:
                    break
                else:
                    _ipp_idle(tries)
                    tries += 1
            if r == 0 and leaveAfter >= 0:
                ring.leave(r)

        def body(r):
            try:
                listen(r)
            except BaseException as e:  # raised again below
                errors.append(e)

        threads = [threading.Thread(target=body, args=(r,), daemon=True) for r in range(self.readers)]
        for t in threads:
            t.start()
        try:
            for i in range(items):
                # A publisher that is refused for this long will be refused for ever.
                # The tries count too, in case the whole process stood still.
                end = _ipp_time.monotonic() + 1.0
                tries = 0
                while not (done := ring.tryPublish(i)) and not errors and (tries < 1000 or _ipp_time.monotonic() < end):
                    _ipp_idle(tries)
                    tries += 1
                if not done:
                    break
        finally:
            over = True
        for t in threads:
            t.join()
        if errors:
            raise errors[0]
        return right
