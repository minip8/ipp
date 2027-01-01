A goat wants to cross a river that is `width` metres wide. It starts on the near bank, at position `0`, and has to get to the far bank, at position `width`. In between there are stones: `stones[i] = [position, height]` is a stone at that position whose top is `height` centimetres above the river bed. The list is in no particular order.

- The goat jumps towards the far bank, each time onto a **dry** stone or onto the far bank. It may jump over stones.
- A jump of `d` metres costs `d * d` units of energy. No jump may be longer than `reach`.
- All jumps together may cost at most `energy`.

The river is rising, and it stops rising when the goat sets off. At water level `w` a stone is dry if its height is **at least** `w`, and under water otherwise. The banks are always dry.

Return the highest water level, in whole centimetres, at which the goat can still cross. There are two special cases:

- Return `-1` if it cannot cross even when all stones are dry.
- Return `-2` if it can cross at every water level, because it needs no stones.

**Example**

```
stones  = [[8, 7], [3, 5], [6, 2]]
width   = 10
reach   = 7
energy  = 40
answer  = 5
```

At level 5 the stones at positions 3 and 8 are dry. The jumps are 3, 5 and 2 metres long and cost 9 + 25 + 4 = 38. At level 6 only the stone at position 8 is left, which is too far for the first jump.

**Constraints**

- `0 <= stones.length <= 10^5`, and no two stones have the same position
- `1 <= width <= 10^9`, `0 < position < width`
- `1 <= height <= 10^9`
- `1 <= reach <= 10^9`
- `1 <= energy <= 9 * 10^15`
