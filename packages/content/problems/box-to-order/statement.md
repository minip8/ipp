A workshop orders screws from many suppliers. When a box arrives, someone has to find the order it belongs to.

- `orders[i] = [code, day, count]` is an open order: its code, the day it is due and the number of screws ordered.
- `boxes[i] = [label, count, note]` is a box: its label, the number of screws inside and a note from the supplier, which may be empty.

Numbers are given as strings. Handle the boxes in the order listed. For each box, try these rules from the top and stop at the first one that finds an order. Only orders that are still **open** count.

1. **`note`**: a word of the note is exactly the code of an open order. Words are separated by single spaces, and upper and lower case differ. If several words qualify, take the first of them in the note. The counts do not matter for this rule.
2. **`exact`**: an open order has the same count as the box. If there are several, take the one due earliest, then the one listed first.
3. **`close`**: the counts of the box and an open order differ by at most `slack`, in either direction. If there are several, take the one due earliest, then the one with the smaller difference, then the one listed first.

An order that gets a box is **closed**, and no later box can match it.

Return one string for each box, in the same order: `"label code rule difference"`, where `rule` is `note`, `exact` or `close` and `difference` is the box's count minus the order's count, such as `-3`, `0` or `12` (no plus sign). If no rule finds an order, the string is `"label none"`.

**Example**

```
orders = [["Q7", "12", "500"], ["Q8", "9", "205"], ["Q9", "15", "200"]]
boxes  = [["red", "200", "second try"], ["blue", "480", "for Q7 as agreed"], ["green", "200", "Q7"], ["grey", "200", ""]]
slack  = 10
answer = ["red Q9 exact 0", "blue Q7 note -20", "green Q8 close -5", "grey none"]
```

- `red`: no word of the note is a code. `Q9` has exactly 200, so it wins although `Q8` is within 10 and due earlier.
- `blue`: the note names `Q7`, so the 20 missing screws do not matter.
- `green`: `Q7` is already closed, so the note does not help. No open order has exactly 200, and `Q8` is within 10.
- `grey`: no order is open any more.

**Constraints**

- `1 <= boxes.length <= 200`, `0 <= orders.length <= 200`, `0 <= slack <= 10^9`
- `1 <= count <= 10^9`, `0 <= day <= 10^9`, without leading zeros
- Codes are all different. Codes and labels are 1 to 10 letters and digits.
- A note has at most 60 characters: letters, digits and single spaces between words.
