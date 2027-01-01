A café keeps a stand of umbrellas by the door for its guests. Each time, a guest either **takes** one umbrella or **brings** one. Guests may bring umbrellas from other branches, so the stand can end up with more than it had in the morning. Nobody can take an umbrella when the stand is empty.

In the morning there are `start` umbrellas in the stand and in the evening there are `end`. Nobody knows what happened in between, except that there were **at most** `most` takes and brings in total.

Return the number of different sequences of takes and brings that fit. Umbrellas and guests are not told apart: two sequences differ only if they have different lengths or if, at some position, one has a take where the other has a bring. A day on which nothing happened is the empty sequence, and it counts if it fits.

**Example**

```
start = 1,  end = 2,  most = 3
answer = 4
```

With one event there is `bring`. With three there are `bring, bring, take`, then `bring, take, bring`, and `take, bring, bring`. No sequence of two events ends with 2 umbrellas.

**Constraints**

- `0 <= start, end <= 100`
- `0 <= most <= 50`
