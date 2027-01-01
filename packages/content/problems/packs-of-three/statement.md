A packing machine puts pears of similar weight into packs of three. Pears arrive one at a time and wait on a tray. Three pears can share a pack when the heaviest weighs **at most** `d` grams more than the lightest.

Implement `PearPacker`:

- `PearPacker(d)` starts with an empty tray.
- `add(weight)` puts a pear of `weight` grams on the tray. If three pears on the tray can now share a pack, the machine takes them off the tray, and the call returns their three weights in ascending order. Otherwise it returns an empty array.

If there are several possible packs, the machine takes the one with the **lightest** lightest pear. If that still leaves a choice, it takes the one with the lightest middle pear, and then the one with the lightest heaviest pear. One call packs at most three pears. Pears of equal weight are separate pears.

**Example**

```
PearPacker(10)
add(150)  ->  []
add(170)  ->  []
add(158)  ->  []
add(160)  ->  [150, 158, 160]
add(165)  ->  []
add(175)  ->  [165, 170, 175]
```

When the pear of 160 grams arrives, 158, 160 and 170 are too far apart (12 grams), but 150, 158 and 160 fit. Only the pear of 170 grams stays on the tray.

**Constraints**

- `0 <= d <= 10^9`, `0 <= weight <= 10^9`
- At most `10^4` calls to `add`
