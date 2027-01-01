from collections import deque
from heapq import heappop, heappush

NEGATIVE = str.maketrans("0123456789", "9876543210")


class Job:
    def __init__(self, strip: str, steps: list[str]):
        self.strip = strip
        self.steps = steps
        self.state = "waiting"
        self.start = 0


class StripLab:
    def __init__(self, workers: int):
        self.idle = workers
        self.jobs = []
        self.waiting = deque()  # may hold cancelled jobs
        self.ends = []  # heap of (time, id), may hold settled jobs

    def submit(self, now: int, strip: str, steps: list[str]) -> int:
        self._advance(now)
        self.jobs.append(Job(strip, steps))
        self.waiting.append(len(self.jobs) - 1)
        self._start_jobs(now)
        return len(self.jobs) - 1

    def status(self, now: int, id: int) -> str:
        self._advance(now)
        return self.jobs[id].state

    def result(self, now: int, id: int) -> str:
        self._advance(now)
        job = self.jobs[id]
        return job.strip if job.state == "done" else ""

    def cancel(self, now: int, id: int) -> bool:
        self._advance(now)
        job = self.jobs[id]
        if job.state == "waiting":
            job.state = "cancelled"
            return True
        if job.state != "running":
            return False
        length = len(job.strip)
        job.state = "stopping"
        heappush(self.ends, (job.start + ((now - job.start) // length + 1) * length, id))
        return True

    def _advance(self, now: int) -> None:
        while self.ends and self.ends[0][0] <= now:
            time, id = heappop(self.ends)
            job = self.jobs[id]
            if job.state == "running":
                self._develop(job)
                job.state = "done"
            elif job.state == "stopping":
                job.state = "cancelled"
            else:
                continue
            self.idle += 1
            self._start_jobs(time)

    def _start_jobs(self, time: int) -> None:
        while self.idle and self.waiting:
            id = self.waiting.popleft()
            job = self.jobs[id]
            if job.state != "waiting":
                continue
            job.state = "running"
            job.start = time
            heappush(self.ends, (time + len(job.strip) * len(job.steps), id))
            self.idle -= 1

    def _develop(self, job: Job) -> None:
        for step in job.steps:
            if step == "mirror":
                job.strip = job.strip[::-1]
            elif step == "roll":
                job.strip = job.strip[1:] + job.strip[0]
            else:
                job.strip = job.strip.translate(NEGATIVE)
