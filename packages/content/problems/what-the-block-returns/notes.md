**Approaches**
- Expected: parse every type into a small tree (a name, or a list of parts). Walk an input and its given type together, and keep a map from placeholder to type. Then build the output with the placeholders replaced. Each character is looked at a constant number of times, so the work is linear in the input and the answer: comparing a placeholder with its earlier type costs no more than the given type at that place is long.
- Without trees: walk both texts with two positions. At a placeholder, skip one balanced type in the given text and store that piece. This works because equal types have equal texts here, but the rule about tuple sizes needs a count ahead.

**How it is built up in an interview**
1. Classes for the types and for a block, and printing them in an exact format. Here the text format is the input and the answer.
2. Infer the return type, with errors for a wrong number of inputs, a mismatch, a placeholder with two types and an unbound placeholder in the output.

**Common wrong turns**
- Splitting a tuple at every comma: `(A,(B,C))` has two parts, not three.
- Replacing placeholders in the text with a plain search: with `A = number`, `(A,A1)` turns into `(number,number1)`.
- A new map for every input: a placeholder has to mean the same in all of them.
- Comparing the parts of two tuples with a zip that stops at the shorter one.
- Looking at the parts before the sizes: `(A,A)` against `(number,text,flag)` is a mismatch, not a conflict.
- Treating `(number)` as `number`.
- Building the output and noticing an unbound placeholder only on the way: `(A,A,...,A,B)` with a long type for `A` gives a text of many millions of characters that is then thrown away. Check all placeholders first. The tests do not have this case, so ask about it.

**Hint ladder**
1. How would you hold `(number,(A,text))` in memory so that its parts are easy to reach?
2. Compare one input with one given type. Which cases are there?
3. What do you have to remember between two inputs?
4. When do you know that a placeholder in the output has no type?

**Follow-ups**
- Could one of the errors be found before anything is plugged in? (Yes, `unbound`: it depends only on the block. Reject such a block when it is defined.)
- The given types can have placeholders too. (Then both sides can be bound: this is full unification. Follow bindings before comparing, give the caller's placeholders other names than the block's, and refuse to bind `A` to a type that contains `A`, such as `(A,text)`.)
- A chain of blocks, each turning `A` into `(A,A)`. (The printed type doubles with every block. Share the parts instead of copying them, and print only when asked.)
- Better messages for the user. (Carry the path to the place, for example "input 2, part 1", and both types.)
- A plain type that fits another, such as `whole` where `number` is expected. (Then the first type seen may not be the right one for a placeholder: decide on a rule, for example the widest type seen, before writing code.)
