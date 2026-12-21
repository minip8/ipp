A company has `n` employees numbered `0` to `n - 1`. `manager[i]` is the direct manager of employee `i`; exactly one employee, the head, has `manager[i] = -1`, and every employee reports up a chain that ends at the head.

The head has urgent news. An employee who knows the news passes it to **all** of their direct reports at once, which takes `informTime[i]` minutes; the reports know it when those minutes are up, and start passing it on to their own reports.

Return the number of minutes until every employee knows the news.

**Example**

```
manager    = [2, 2, -1, 2, 0, 0]
informTime = [4, 0,  1, 0, 0, 0]   ->   5
```

The head, employee 2, tells 0, 1 and 3 after 1 minute. Employee 0 tells 4 and 5 after 4 more minutes: 5 in total.

**Constraints**

- `1 <= n <= 10^5`
- `0 <= informTime[i] <= 1000`; `informTime[i] = 0` for employees with no reports
- The reporting structure is a tree rooted at the head.
