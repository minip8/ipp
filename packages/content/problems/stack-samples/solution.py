class Solution:
    def callEvents(self, samples: list[list[str]]) -> list[str]:
        events = []
        running = []
        for sample in samples:
            same = 0
            while same < len(running) and same < len(sample) and running[same] == sample[same]:
                same += 1
            events += ["< " + name for name in reversed(running[same:])]
            events += ["> " + name for name in sample[same:]]
            running = sample
        return events
