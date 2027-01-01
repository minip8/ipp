**What is being tested**
Turning a page of rules into small functions, some vector geometry, and care with exact comparisons. The reported task leaves the method open and asks for as many served users as possible. Here the method is fixed so that the answer is unique; the open version makes a good discussion afterwards.

**Approach**
- With vectors `a` and `b`, `cos = a·b / (|a||b|)`. Square it to lose the roots: for a limit angle below 90° whose squared cosine is `p/q`, the angle is smaller than the limit exactly when `a·b > 0` and `q (a·b)^2 > p |a|^2 |b|^2`. `cos² 45° = 1/2` and `cos² 30° = 3/4`.
- One helper `closer(a, b, p, q)` serves all three rules. For "at most 45°" the comparison includes equality, so either pass a flag or compare the other way round.
- Then: list the usable relays per station, sort the stations by how many there are, and for each one go through its relays. To find a free band, mark the bands of the close stations the relay already serves.
- Cost: `stations * relays` for the steepness, times `others` for the few that pass, then at most `most` comparisons per relay looked at.

**Sizes**
A difference of two points has coordinates up to 10^4, so a squared length is at most `3 * 10^8` and a product of two at most `9 * 10^16`. Times 100 that is `9 * 10^18`, which just fits in a signed 64-bit number.

**Common wrong turns**
- Testing the squared cosine without the sign of the product: a relay straight below then counts as straight up.
- Measuring from the wrong place. Steepness and the others are seen from the **station**, closeness is seen from the **relay**.
- Using the `z` axis as straight up.
- `acos` and a comparison with 45.0: exact limits come out on either side.
- Choosing the least busy relay first and giving up when it has no band free, instead of trying the next one.
- Recounting the usable relays as they fill up. The order is fixed at the start.

**Hint ladder**
1. Which three points make each angle, and which of them is the corner?
2. How do you compare an angle with a limit without computing the angle?
3. Can you avoid the square root too?
4. What do you need to remember per relay to know which bands are free?

**Follow-ups**
- Why serve the stations with few choices first? They lose everything if their only relay fills up, while the others can go elsewhere. It is a rule of thumb, not a guarantee. Can the candidate find a case where it loses a station?
- Improve the plan: for each station left over, try to move one already served station to another relay or band to make room. Repeat while it helps.
- How far from the best are we? Ignore the bands: what remains is a matching with capacities, solved by maximum flow, and its value is an upper bound. With the bands it contains graph colouring, which is why no fast exact method is expected.
- Write a checker that takes any plan and reports the broken rules. It is a good first thing to write, since it tests every later version.
- A million stations: put the points in a grid or tree by direction, so that each station only looks at relays nearby.
- Relays move. How do you keep most stations on the same relay from one minute to the next?
