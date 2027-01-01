A cook's application lists the kitchens they have worked in. `jobs[i] = [first, last]` gives the first and the last month of job `i`, and **both months count as worked**. A month is written `"YYYY-MM"`. For a job the cook still has, `last` is the word `"now"`, which stands for the current month `today`.

Jobs are in no particular order and may overlap, because many cooks work in two kitchens at once. A month with several jobs counts **once**, and a month without a job does not count.

Return the cook's experience in **full years**: the number of months worked, divided by 12 and rounded down.

**Example**

```
jobs   = [["2021-03", "2021-12"], ["2019-11", "2020-02"], ["2021-10", "now"]]
today  = "2022-08"
answer = 1
```

| months worked | how many |
|---|---|
| November 2019 to February 2020 | 4 |
| March 2021 to August 2022 | 18 |

That makes 22 months, which is one full year.

**Constraints**

- `0 <= jobs.length <= 10^5`
- Years run from `1000` to `9999`, months from `01` to `12`
- `first <= last <= today` for every job, with `"now"` read as `today`
