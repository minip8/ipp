Visitors of a holiday resort carry a pass, and a gate reads it to find out what the visitor may enter. The pass stores a list of codes packed into one string: each code is written as its length, always with **two digits**, followed by the code itself. Codes consist of capital letters and digits. For example, `"03SKI05POOL2"` holds the codes `SKI` and `POOL2`.

- `Gate(accepted)` sets up a gate with the list of codes it accepts.
- `unpack(packed)` returns the codes on the pass, in the order in which they are stored.
- `exact(packed)` returns the codes on the pass that the gate accepts, in the order of the pass.
- `covered(packed)` also understands general codes: a code on the pass covers every accepted code that **starts with** it, including one that is equal to it. Go through the codes on the pass in order, and for each list the accepted codes it covers, in the order of `accepted`. An accepted code covered by several codes on the pass is listed only the first time.

**Example**

```
Gate(["POOL2", "SKI", "POOL1", "SPA", "POOL2VIP"])
unpack("03SKI05POOL204POOL")    -> ["SKI", "POOL2", "POOL"]
exact("03SKI05POOL204POOL")     -> ["SKI", "POOL2"]
covered("03SKI05POOL204POOL")   -> ["SKI", "POOL2", "POOL2VIP", "POOL1"]
```

In the last call, `POOL2` covers `POOL2` and `POOL2VIP`. After that, `POOL` adds only `POOL1`, since the other two are already listed.

**Constraints**

- `1 <= accepted.length <= 5000`. Accepted codes are distinct, have 1 to 99 characters each and at most `5 * 10^4` characters together.
- `packed` is well formed and holds 0 to 5000 codes of 1 to 99 characters. The codes on one pass are distinct.
- At most 50 calls
