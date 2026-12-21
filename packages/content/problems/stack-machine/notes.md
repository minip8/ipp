**Approaches**
- Expected: split on spaces and simulate with a stack (an array). Check the stack size before every pop, the range after every push, and emptiness at the end. O(length) time.
- Parse numbers with care: a number can be up to 10^9, which overflows nothing in 64 bits, but in 32-bit languages `int` is still fine (10^9 < 2^31); what matters is that values over 2^20 - 1 fail.

**Common wrong turns**
- Operand order for `-`: it is `top - second`, not `second - top`.
- Checking the range of the result only for `-` (negative) and forgetting that `+` and pushed numbers can exceed 2^20 - 1.
- Not failing on an empty stack at the end, or failing on a non-empty stack with more than one element (that is fine: return the top).
- Mutating the stack before checking there are enough operands, then returning -1 anyway: fine for the answer, but say so; in a real machine that matters.
- Building the token list with a regex split that keeps empty strings.

**Hint ladder**
1. What data structure does the description name?
2. For each instruction, what must be true before you apply it, and what must be true after?
3. Write the loop with one check per failure rule; test the order of operands for `-` on "4 5 6 -".

**Follow-ups**
- Add `*` and `/` (division by zero, integer division rules), or a `SWAP` instruction.
- Report *which* instruction failed and why.
- Make it an interpreter class with a configurable word size; how would you test it?
- How does a real stack-based VM (JVM, WebAssembly) verify that a program cannot underflow before running it?
