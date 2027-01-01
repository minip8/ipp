A museum guide app gets its new features in small steps. Support wants to know why a visitor does not see a feature. Write the class `Rollouts` that answers this.

**`Rollouts(rollouts, needs)`**

Each line of `rollouts` is `feature;countries;versions`, for example `quiz;fr,de;ios:4.2,android:4.10`.

- `countries` are separated by commas. A single `*` means every country.
- `versions` has the lowest app version for each platform. On a platform that is not listed, no version is new enough.

`needs` is the text of a file. A line `quiz: login, maps` says that `quiz` needs `login` and `maps`.

- There may be spaces around every name. A line may end right after the colon, without any names.
- Skip blank lines and lines whose first character other than a space is `#`.
- A feature can have several lines; it needs everything on all of them. A name can be repeated.

**`check(feature, country, platform, version, active)`**

Returns `on` or the reason why `feature` is off for this visitor. `active` lists the features the visitor already has. Use the first rule that applies:

1. The country is not listed, or the version is too low: `off: country`, `off: version`, or `off: country, version` if both are true.
2. The feature is in a **cycle**, which means that it needs itself, directly or through others: `off: cycle a, b`. List the feature itself and every other feature that it needs and that also needs it, directly or through others.
3. One of the features it needs, directly or through others, is in a cycle: `off: leads to cycle`.
4. One of the features it needs, directly or through others, is **missing**, which means that it is neither in `active` nor in `rollouts`: `off: missing a, b`. List all of them.
5. Otherwise: `on`.

Names in an answer are sorted as strings (`b10` before `b9`) and separated by a comma and a space.

For rules 2 to 4, do not look at what an active or a missing feature needs. For a needed feature in `rollouts`, its countries and versions do not matter.

Versions are numbers separated by dots, compared number by number from the left. A number that is not there counts as 0, so `4.10` is higher than `4.9`, and `4` is equal to `4.0`.

**Example**

```
rollouts = ["quiz;fr,de;ios:4.2,android:4.10",
            "maps;*;ios:4,android:4",
            "tours;*;ios:5",
            "audio;*;ios:5"]
needs    = "# spring release\nquiz: login, maps\n\ntours: audio\naudio: tours, maps\n"

check("quiz", "fr", "android", "4.9", ["login"])   -> "off: version"
check("quiz", "it", "ios", "4.1.9", [])            -> "off: country, version"
check("quiz", "fr", "android", "4.10", ["login"])  -> "on"
check("quiz", "fr", "android", "4.10", [])         -> "off: missing login"
check("tours", "it", "ios", "5.0", [])             -> "off: cycle audio, tours"
```

**Constraints**

- `1 <= rollouts.length <= 500`, no feature has two lines, and `feature` is always one of them
- `needs` names at most 2000 features to the right of the colons
- `feature` is never in `active`. `0 <= active.length <= 50`
- Names have 1 to 12 characters: lowercase letters, digits and `-`. Countries have two lowercase letters; `platform` is `ios`, `android` or `web`
- Versions have 1 to 4 numbers from `0` to `10^6`, without leading zeros
- At most `200` calls to `check`
