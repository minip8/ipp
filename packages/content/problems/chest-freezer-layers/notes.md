**Approaches**
- Plain lists per layer with a scan for the heaviest and the lightest: right, and a good first version. Every tub taken out costs O(size of two layers).
- Expected: per layer, something that gives both the first and the last tub in the order (heavier first, then smaller id). In C++ one `set` per layer. In Python two heaps per layer with lazy deletion. Plus one global set of ids. O(log n) per tub stowed or taken out.
- All layers beneath the highest non-empty one are always full: `stow` fills from the bottom, and a gap beneath is closed at once. So one number per freezer, the highest non-empty layer, replaces every search for a layer.

**How it is built up in an interview**
1. One freezer, `stow`, and `serve` from the highest layer only.
2. Reaching into the layer beneath, with the drop.
3. Expiry, then several freezers with shared ids.

A simpler version of the question has layers of given sizes and fills from the top. It throws out all expired items at the start of a retrieve, then takes the heaviest item from the first layer that is non-empty and at least half empty. There a second heap ordered by expiry time does the cleaning.

**Common wrong turns**
- "Less than half full" as `count <= capacity / 2` or with rounding. Use `2 * count < capacity`: 1 of 2 does not count, 1 of 3 does.
- Deciding once per `serve` what is within reach. It has to be decided again for each tub.
- Throwing out old tubs early, or ignoring them while looking for the heaviest: they still take up a place, an id and one of `count`.
- Not freeing the id of a tub that was thrown away.
- Dropping the tub with the smallest id when several are equally light.
- Lazy deletion keyed by id: an id can come back with another weight, and an old heap entry then looks valid. Number the stows and key by that number.
- `time >= stowed + keep`: the tub is still good at exactly that time.

**Hint ladder**
1. Write `serve` for one tub. What do you need to know about a layer?
2. Which layers can be partly full?
3. You need the heaviest and the lightest tub of a layer, and tubs leave at both ends. Which structure gives you that?

**Follow-ups**
- Throw out every old tub at the start of each call. (A heap by expiry time finds them, but they leave gaps in the middle: first agree on a rule for closing those.)
- Two people serve from different freezers at the same time. (A lock per freezer, and a separate one for the ids. Reserve the id first and give it back if the freezer is full.)
- Move a tub from one freezer to another as a single step. (Lock both freezers, always in order of their numbers.)
- Look up where a tub is by its id. (A map from id to freezer and layer, updated when a tub drops.)
