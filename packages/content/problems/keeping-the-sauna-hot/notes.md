**What this is testing**
Three everyday jobs of embedded code in one: a bit field, a table, a small state machine. Each is easy; the marks are for clean borders between them and for the edges.

**Approaches**
- The reading: put the eight bytes into one unsigned 64-bit word (byte 0 lowest), shift, mask, and subtract `2^width` if the top bit of the field is set. Or collect it bit by bit.
- The temperature: clamp, find the neighbours with a binary search (or go along the table), then `t0 + floor((t1 - t0) * (r - r0) / (r1 - r0))`.
- The state: one counter for frames that ask for the normal change and one for broken frames, or only one counter and the state it is counting towards. Write down, for each state, where this frame wants to go. If that is the same place as with the frame before, count on; else start at 1, or at 0 if it wants to stay.

**Common wrong turns**
- No sign: -1 in 8 bits is read as 255.
- Building the word in 32 bits, or shifting a byte left by more than 31 as an `int`.
- `/` in C and C++ cuts towards zero. With a falling line the product is negative, and the result is one too high.
- Only one counter that does not notice a change of wish: one cold frame and then one broken frame are not two in a row of anything.
- A broken frame must end a row of cold frames, and a good frame a row of broken ones.
- `coldBelow` and `hotAbove` mixed into one border. Ask why there are two (otherwise the stove would switch all the time around one temperature).

**Hint ladder**
1. Write the three steps as three functions. What goes into each and what comes out?
2. How do you get from 8 bits to a signed number?
3. For one frame and one state: to which state does this frame want to go?
4. What has to happen with the count if two frames in a row want different things?

**Follow-ups**
- No frame has arrived for a second. What should the controller do, and where does this check belong?
- The sensor sends the highest byte first. What changes in step 1?
- In C the table has to be in read-only memory and there is no division instruction. What can be computed beforehand?
- Write the table of states as data instead of as `if`s. When is that better?
- How would you test each of the steps on its own?
