In a visual programming tool, every block has typed inputs and one typed output. Some blocks work for many types: a block with the inputs `A` and `(A,B)` and the output `B` takes any two types that fit this pattern.

A **type** is one of these, written without spaces:

- a **plain type**: a word of lowercase letters, such as `number`
- a **placeholder**: one capital letter, with or without digits after it, such as `A` or `T12`
- a **tuple**: one or more types in parentheses, separated by commas, such as `(number,(A,text))`. A tuple of one type, `(number)`, is not the same as `number`.

`inputs` and `output` are the types of a block. `given` holds the types that are plugged into its inputs, in order; they contain no placeholders. Return the type that comes out of the block, with every placeholder replaced, or an error.

Compare each input with the given type in the same position:

- A plain type fits only the same plain type.
- A tuple fits only a tuple with the same number of parts, and each part must fit.
- A placeholder fits any type, and from then on stands for exactly that type everywhere in the block.

Return the **first** error found when checking in this order:

1. `"error: count"` if `inputs` and `given` have different lengths.
2. Then go through the inputs from left to right, and through the parts of a tuple from left to right. Return `"error: mismatch"` at a plain type or tuple that does not fit, and `"error: conflict"` at a placeholder that already stands for a different type. Two tuples with different numbers of parts are a mismatch at once, before any of their parts are looked at.
3. `"error: unbound"` if `output` has a placeholder that does not appear in `inputs`.

**Example**

```
inputs = ["A", "(A,B)"]
output = "(B,(A,flag))"

given = ["number", "(number,(text,text))"]   ->  "((text,text),(number,flag))"
given = ["number", "(text,text)"]            ->  "error: conflict"
given = ["number", "text"]                   ->  "error: mismatch"
```

In the second case `A` already stands for `number` when it meets `text`.

**Constraints**

- `0 <= inputs.length, given.length <= 1000`
- All types together have at most `10^5` characters, and so does the answer.
- Tuples are nested at most 100 deep.
