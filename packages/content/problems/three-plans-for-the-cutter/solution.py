class Solution:
    def bestPay(self, times: list[int], pays: list[int], minutes: int) -> list[int]:
        one_job = 0
        once = [0] * (minutes + 1)  # once[m]: most pay within m minutes
        mix = [0] * (minutes + 1)
        for t, pay in zip(times, pays):
            one_job = max(one_job, minutes // t * pay)
            for m in range(minutes, t - 1, -1):  # downwards: once[m - t] is without this job
                total = once[m - t] + pay
                if total > once[m]:
                    once[m] = total
            for m in range(t, minutes + 1):  # upwards: mix[m - t] may contain this job
                total = mix[m - t] + pay
                if total > mix[m]:
                    mix[m] = total
        return [one_job, once[minutes], mix[minutes]]
