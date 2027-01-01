A ticket agency pays a theatre before the show, but holds back part of the money in case the show is cancelled. How much it holds back depends on the channel through which the tickets were sold.

- Sale `i` was made through `channels[i]` and brought in `amounts[i]` cents. A channel can have many sales.
- `rules[j] = [rate, cap]` is the rule for the channel `ruleChannels[j]`. The rate is in hundredths of a percent, so `250` means 2.5%.
- `fallback = [rate, cap]` is the rule for every channel that is not in `ruleChannels`.

For each channel, take `rate` of the **total** of its sales, rounded **down** to a whole cent, but never more than `cap` cents. The cap applies to each channel separately, also to channels that use the fallback rule.

Return the sum of what is held back over all channels, in cents.

**Example**

```
channels     = ["app", "kiosk", "app", "phone"]
amounts      = [30000, 9999, 50000, 20000]
ruleChannels = ["app", "kiosk"]
rules        = [[1000, 6000], [250, 5000]]
fallback     = [2000, 3000]
answer       = 9249
```

| channel | total | rate | share | cap | held back |
|---|---|---|---|---|---|
| `app` | 80000 | 10% | 8000 | 6000 | 6000 |
| `kiosk` | 9999 | 2.5% | 249.975 | 5000 | 249 |
| `phone` | 20000 | 20% (fallback) | 4000 | 3000 | 3000 |

**Constraints**

- `0 <= channels.length = amounts.length <= 10^4`, `0 <= ruleChannels.length = rules.length <= 10^4`
- `0 <= amounts[i] <= 10^9`, `0 <= rate <= 10000`, `0 <= cap <= 10^9`
- Channel names have 1 to 20 lowercase letters. The names in `ruleChannels` are all different, and some may have no sales.
