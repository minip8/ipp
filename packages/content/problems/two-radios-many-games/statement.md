Two radio stations report live from the same chess tournament, where many games are played at once. Each station reads out the moves as messages `(game, move)`. The stations may jump between the games as they like, and one may be far behind the other. What counts is the order **within each game**.

The two reports are **the same** if, for every game, both stations read out the same moves in the same order.

A listener hears both stations and checks them while they are still on air:

- `RadioCheck()` starts before the first message.
- `hear(radio, game, move)` takes the next message of station `radio`, which is `0` or `1`. It returns `false` if the messages heard so far already prove that the reports are not the same, **whatever either station says later**, and `true` otherwise.
- `waiting()` returns how many messages have been heard from only one station so far and still wait for the other one to say them. Once `hear` has returned `false` there is nothing left to wait for, and it returns `0`.
- `same()` returns whether the two reports are the same if both stations stop **now**.

The tournament can go on for weeks, so the listener must not remember more than the messages that are still waiting. The same move may be played several times in one game. Once `hear` has returned `false`, it returns `false` for every later message too.

**Example**

```
RadioCheck()
hear(0, 1, "e4")   -> true
hear(0, 2, "d4")   -> true
hear(1, 2, "d4")   -> true     game 2 before game 1 is allowed
waiting()          -> 1        e4 in game 1
same()             -> false    station 1 has not said it
hear(1, 1, "e4")   -> true
same()             -> true
hear(1, 1, "c5")   -> true     now station 1 is ahead
hear(0, 1, "e5")   -> false    the second move of game 1 is c5 or e5, not both
```

**Constraints**

- `0 <= game <= 10^9`
- `move` has 1 to 7 characters: letters, digits, `+`, `#`, `=` and `-`
- At most `10^5` calls
