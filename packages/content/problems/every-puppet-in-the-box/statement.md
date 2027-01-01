A puppet theatre has a box of loose puppet parts. `parts[i] = [kind, name]` is one part, such as `["head", "fox"]`. No two parts have the same name.

A puppet is made of exactly **one part of every kind** that is in the box. Some parts cannot be used together: `clashes[j] = [a, b]` names two parts that must not both be on the same puppet.

Return every puppet that can be made.

- Write a puppet as the list of the names of its parts, ordered by their **kind** in alphabetical order.
- Order the puppets alphabetically by their first name, those with the same first name by their second name, and so on.

If no puppet can be made, return an empty list.

**Example**

```
parts   = [["legs", "stilts"], ["head", "owl"], ["body", "barrel"],
           ["head", "fox"], ["legs", "boots"], ["body", "sack"]]
clashes = [["owl", "sack"], ["stilts", "barrel"]]
answer  = [["barrel", "fox", "boots"],
           ["barrel", "owl", "boots"],
           ["sack", "fox", "boots"],
           ["sack", "fox", "stilts"]]
```

The kinds in alphabetical order are `body`, `head` and `legs`. Without the clashes there would be 8 puppets. The barrel cannot stand on stilts, and the owl does not go with the sack.

**Constraints**

- `1 <= parts.length <= 20`, `0 <= clashes.length <= 100`
- Kinds and names consist of 1 to 10 lowercase letters. A name can be the same word as a kind.
- The two names of a clash are different and both are in the box. They can be of the same kind, and the same clash can be listed again, also the other way round.
