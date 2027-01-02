# interview++ test harness for "safe-to-shred". Appended after the candidate's code in judged runs.
# Drives the candidate's Shredder, also with real threads on a linked list, and returns what it saw.
import sys
import threading
import time as _ipp_time  # the candidate may have `from time import time`


class ShredCheck:
    def __init__(self, readers):
        self.readers = readers
        self.shredded = []
        self.shredder = Shredder(readers, lambda page: self.shredded.append(page))

    def enter(self, reader):
        self.shredder.enter(reader)

    def leave(self, reader):
        self.shredder.leave(reader)

    def retire(self, page):
        self.shredder.retire(page)

    def collect(self):
        self.shredded = []
        self.shredder.collect()
        return self.shredded

    def retireMany(self, first, count):
        for page in range(first, first + count):
            self.shredder.retire(page)

    def collectOften(self, times):
        self.shredded = []
        for _ in range(times):
            self.shredder.collect()
        return len(self.shredded)

    def race(self, rounds):
        sys.setswitchinterval(1e-5)  # switch often, so that a page that is shredded too early shows
        length = 12
        head = length + rounds  # one more place, whose link is the head of the list
        links = [*range(1, length), -1, *[-1] * rounds, 0]
        shreds = [0] * (length + rounds)
        stood_on_shredded = [0] * self.readers
        over = False
        errors = []

        def shred(page):
            shreds[page] += 1

        shredder = Shredder(self.readers, shred)

        def walk(r):
            try:
                while not over:
                    shredder.enter(r)
                    i = links[head]
                    while i >= 0:
                        if (i + r) % 2 == 0:
                            _ipp_time.sleep(0)
                        stood_on_shredded[r] += shreds[i] > 0
                        i = links[i]
                    shredder.leave(r)
            except BaseException as e:  # raised again below
                errors.append(e)

        threads = [threading.Thread(target=walk, args=(r,), daemon=True) for r in range(self.readers)]
        for t in threads:
            t.start()
        removed = []
        try:
            for k in range(rounds):
                at = head
                for _ in range(k * 7 % length):
                    at = links[at]
                page = links[at]
                links[at] = links[page]  # the page keeps its own link, for readers who stand on it
                shredder.retire(page)
                removed.append(page)
                links[length + k] = links[head]
                links[head] = length + k
                shredder.collect()
                if k % 2 == 0:
                    _ipp_time.sleep(0)
        finally:
            over = True
        for t in threads:
            t.join()
        if errors:
            raise errors[0]
        shredder.collect()
        return [sum(stood_on_shredded), sum(shreds[p] == 0 for p in removed), sum(shreds[p] > 1 for p in removed)]
