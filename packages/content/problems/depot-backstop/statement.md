Several polar camps keep a shared logbook of their supplies. Each entry is a string `"time camp item change"`, its four fields separated by single spaces. `"40 ridge fuel -15"` says that at time 40 camp `ridge` asked to take 15 units of fuel. A positive change is a delivery, a negative one a withdrawal.

Every camp has its own stock of every item, and every stock starts at 0. One camp, named by `depot`, is the **depot**, which helps the others out.

Handle the entries in order of time. Entries with the same time are handled in the order in which they are listed; the logbook itself may be out of order.

- A **delivery** is always added to the camp's stock.
- A **withdrawal** is handled by the first of these rules that applies:
  1. If the camp has enough of the item, the whole amount comes from its own stock.
  2. If the camp is not the depot, and its stock and the depot's stock of the **same item** are enough together, the camp's stock goes to 0 and the depot's stock gives the rest.
  3. Otherwise the withdrawal is **refused** and no stock changes.

What the depot gives is not paid back: later deliveries belong to the camp that receives them.

Return every stock that is not 0 at the end, the depot's included, as strings `"camp item amount"`. Sort them by camp and then by item, both alphabetically.

**Example**

```
entries = ["10 base fuel 50", "20 ridge fuel 30", "40 ridge fuel -45", "30 ridge flour 8", "50 ridge fuel -36"]
depot   = "base"
answer  = ["base fuel 35", "ridge flour 8"]
```

| time | entry | what happens | `base` fuel | `ridge` fuel | `ridge` flour |
|---|---|---|---|---|---|
| 10 | `base` fuel +50 | delivery | 50 | 0 | 0 |
| 20 | `ridge` fuel +30 | delivery | 50 | 30 | 0 |
| 30 | `ridge` flour +8 | delivery | 50 | 30 | 8 |
| 40 | `ridge` fuel -45 | 30 of its own, 15 from the depot | 35 | 0 | 8 |
| 50 | `ridge` fuel -36 | refused: only 35 in all | 35 | 0 | 8 |

**Constraints**

- `1 <= entries.length <= 10^4`
- `0 <= time <= 10^9`; `change` is a whole number from `-10^9` to `10^9`, never 0
- Camp names, item names and `depot` are 1 to 10 lowercase letters. The depot may have no entries of its own.
