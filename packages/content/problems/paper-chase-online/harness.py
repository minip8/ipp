# interview++ test harness for "paper-chase-online". Appended after the candidate's code in judged runs.
# Plays the website and returns the candidate's word with the number of requests.


class ChaseCheck:
    MAX_REQUESTS = 10**6

    def findWord(self, start, pages, hall):
        replies = {address: [self._reply(r) for r in rest] for address, *rest in pages}
        asked = dict.fromkeys(replies, 0)
        requests = 0

        def get(address):
            nonlocal requests
            requests += 1
            if requests > self.MAX_REQUESTS:
                raise RuntimeError("get() was called more than a million times")
            if address in replies:
                mine = replies[address]
                asked[address] += 1
                return mine[min(asked[address], len(mine)) - 1]
            if isinstance(address, str) and address.startswith("/hall/"):
                number = address[6:]
                if number.isdecimal() and str(int(number)) == number and 1 <= int(number) <= hall:
                    return 200, f"next:/hall/{int(number) + 1};" if int(number) < hall else "next:/garden;"
            return 404, ""

        word = Solution().findWord(start, get)
        return [word, f"{requests} requests"]

    @staticmethod
    def _reply(text):
        status, _, body = text.partition(" ")
        return int(status), body
