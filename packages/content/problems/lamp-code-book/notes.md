This is Huffman coding, with a fixed tie rule so that there is one right answer.

**Approaches**
- Expected: count, then a min-heap of `(weight, smallest character, tree)`. The smallest character is different for every tree, so ties are always settled and the trees themselves are never compared. Walk the finished tree once to get all codes, then join the codes of the text. O(n + k log k) plus the length of the output, for k distinct characters.
- Scanning a list for the two lightest trees is O(k^2). With 62 characters that is fine; ask what changes for a large alphabet.
- Decoding: walk down from the top, one bit per step, and go back to the top at each character. A map from code to character, with the bits read so far as the key, also works, because no code is the start of another.

**Reading the written tree**
Each `*` is followed by exactly two trees, so reading from left to right leaves no doubt about the shape. A recursive reader is the natural answer. A stack of codes also does it: start with the empty code, pop one for each character of the string, and for a `*` push code + `1`, then code + `0`.

**Common wrong turns**
- Settling ties by order of insertion, or only between single characters. A joined tree takes part with the smallest character inside it.
- A single distinct character gets the empty code, so the text is lost.
- Assuming that the decoder can rebuild the tree with the encoder's rule. It only gets a tree, of any shape.
- In the decoder, stepping down from the top of a one-character tree. The top is already the character, and each `0` stands for one of them.
- Adding to the front of a string for each bit, or cutting the read part off the front of `bits` each time: quadratic.

**Hint ladder**
1. Which two characters should have the longest codes?
2. After joining those two, what is left is the same task with one tree less. What do you need to pick from it quickly?
3. What can you store next to the weight so that equal weights are always settled?

**Follow-ups**
- Why is no code the start of another? (Characters are only at the ends of the tree.)
- Is the result the shortest possible? (Yes among codes that give each character a fixed string of whole bits and where no code starts another. With other tie rules the codes differ, but the total length does not.)
- How deep can the tree get? (k - 1 steps, when the weights grow like Fibonacci numbers. Matters for recursion and for codes kept in a machine word.)
- How large is the tree compared with the message? Could you send only the lengths of the codes? (Yes, if both sides give out codes in a fixed order, as canonical Huffman codes do.)
- Really packing the bits into bytes: how does the decoder know where the last byte ends? (Send the number of characters or of bits.)
- The text is a stream that can only be read once.
