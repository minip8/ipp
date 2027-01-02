# interview++ test harness for "paid-by-the-number". Appended after the candidate's code in judged runs.
# Carries the telegrams with a simulated clock, counts the numbers in them and returns what shed 0 reported.
import heapq as _ipp_heapq


class TelegramCheck:
    def middleWeight(self, weights, seed):
        sheds = len(weights)
        limit = 200 * sheds
        now = made = paid = 0
        events = []
        reports = []
        broken = None

        def stop(why):
            nonlocal broken
            broken = broken or why
            raise RuntimeError(broken)

        def sender(me):
            def send(to, numbers):
                nonlocal seed, made, paid
                if not isinstance(to, int) or not 0 <= to < sheds or to == me:
                    stop(f"shed {me} cannot send a telegram to {to}")
                numbers = list(numbers)
                if not numbers or not all(isinstance(v, int) and -2**31 <= v < 2**31 for v in numbers):
                    stop("a telegram needs at least one number, and each must be a whole number of 32 bits")
                paid += len(numbers)
                if paid > limit:
                    stop(f"the telegrams cost more than {limit}, the limit for {sheds} sheds")
                seed = (seed * 1103515245 + 12345) % 2**31
                made += 1
                _ipp_heapq.heappush(events, (now + 1 + (seed >> 16) % 50, made, me, to, numbers))
            return send

        def reporter(me):
            def report(weight):
                if me != 0:
                    stop(f"shed {me} called report(), which only shed 0 may do")
                if len(reports) < 10:
                    reports.append(weight)
            return report

        programs = [Shed(i, sheds, list(w), sender(i), reporter(i)) for i, w in enumerate(weights)]
        for p in programs:
            p.start()
        while events:
            now, _, me, to, numbers = _ipp_heapq.heappop(events)
            programs[to].receive(me, numbers)
        if broken:  # the candidate caught it
            raise RuntimeError(broken)
        return reports
