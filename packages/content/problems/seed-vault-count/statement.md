A seed vault keeps its seeds in numbered drawers. A drawer's address is a list of numbers, one per level of the building: for example hall, rack, shelf, drawer. Every vault has its own number of levels, so you do not know in advance how long an address is.

`levels[d]` is the number of choices at level `d`, numbered from 0. With `levels = [2, 3]` the addresses are `[0, 0]`, `[0, 1]`, `[0, 2]`, `[1, 0]`, `[1, 1]` and `[1, 2]`.

Implement `countSeeds(levels, peek)`. It returns the total number of seeds in all drawers.

You can only look into one drawer at a time: `peek(address)` takes a full address and returns the number of seeds in that drawer. An address of the wrong length, or with a number outside `0 .. levels[d] - 1`, stops the test with an error.

If some level has 0 choices, the vault has no drawers and the answer is 0.

**Example**

```
levels = [2, 3]

peek([0, 0]) = 4    peek([0, 1]) = 0    peek([0, 2]) = 7
peek([1, 0]) = 1    peek([1, 1]) = 5    peek([1, 2]) = 2

answer = 19
```

The samples show the contents as one list `drawers`, in the order of the addresses above (the last number changes fastest): `[4, 0, 7, 1, 5, 2]`. Your function receives only `levels` and `peek`.

**Constraints**

- `1 <= levels.length <= 16`
- `0 <= levels[d] <= 5 * 10^4`, and there are at most `5 * 10^4` drawers
- `0 <= peek(address) <= 10^9`
