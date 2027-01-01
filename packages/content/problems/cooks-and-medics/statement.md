An expedition is hiring. `n` people have applied, and person `i` asks for a fee of `fees[i]`. Character `i` of the string `skills` says what that person can do:

| character | can cook | can treat the sick |
|---|---|---|
| `C` | yes | no |
| `M` | no | yes |
| `B` | yes | yes |
| `-` | no | no |

A crew is **ready for size `k`** if at least `k` of its members can cook and at least `k` can treat the sick. Somebody who can do both counts for both.

Nobody knows yet how large the expedition will be. Return an array `answer` of length `n`, where `answer[k - 1]` is the smallest total fee of a crew that is ready for size `k`, or `-1` if even hiring everybody is not enough. Each `k` is a separate question: it does not matter who was hired for another `k`.

**Example**

```
fees   = [6, 8, 9, 1, 4, 12]
skills = "CMB-MB"
answer = [9, 19, 31, -1, -1, -1]
```

- `k = 1`: person 2 alone can do both, for 9. Persons 0 and 4 together would cost 10.
- `k = 2`: persons 0, 2 and 4 cost `6 + 9 + 4 = 19`.
- `k = 3`: persons 0, 2, 4 and 5 cost `6 + 9 + 4 + 12 = 31`.
- Only three people can cook, so larger crews are never ready.

**Constraints**

- `1 <= n <= 10^5`, where `n = fees.length = skills.length`
- `1 <= fees[i] <= 10^9`
- `skills` contains only the characters `C`, `M`, `B` and `-`.
