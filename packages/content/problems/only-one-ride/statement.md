The gate of a ski lift reads the number of every ski pass that goes through. The lift company wants to ask people who rode **only once** why they did not come back, starting with the one who has been away the longest.

- `LiftGate()` starts with no rides.
- `scan(passes)` records some rides, in the order in which they happened. All of them come after the rides of earlier calls. A pass can appear several times in one call.
- `first()` looks at all rides so far and returns the pass that was scanned **exactly once**, or, if there are several, the one whose ride was the **earliest**. It returns `-1` if there is no such pass. It only looks: nothing is removed, and the same call again gives the same answer.

A pass that was scanned a second time can never be the answer again.

The gate runs all season. `first` must not go through all passes each time it is called.

**Example**

```
LiftGate()
first()               -> -1
scan([40, 7, 40, 9])
first()               -> 7      40 has two rides
scan([12, 7])
first()               -> 9      now 7 has two rides as well
first()               -> 9
scan([9, 12])
first()               -> -1
scan([7, 3])
first()               -> 3
```

**Constraints**

- `1 <= pass <= 10^9`
- `1 <= passes.length`, and all `scan` calls together have at most `2 * 10^5` numbers
- At most `10^5` calls
