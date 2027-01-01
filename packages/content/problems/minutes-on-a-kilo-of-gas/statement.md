A few friends share some hot-air balloons. Each time somebody refills the gas of a balloon, they add a row to a file:

```
pilot,balloon,minutes,kilos,date
```

`minutes` is how long this pilot flew the balloon since the last refill, and `kilos` is the gas that was filled in to replace what was burned. The date is written as `YYYY-MM-DD`. The rows are in **no particular order**, and a pilot can refill the same balloon several times on one day.

- `GasLog(rows)` gets the rows of the file, without the header.
- `usage(pilot, first, last)` tells how long a kilo of gas lasts for this pilot in each balloon. It looks only at the pilot's own rows with a date from `first` to `last`, **both included**. For each balloon in those rows it returns the string `"balloon value"`. The value is the pilot's total minutes in this balloon divided by the total kilos, in **hundredths, rounded down**: 110 minutes on 45 kilos are 2.444... minutes per kilo, so the value is `244`.

The strings are ordered by the name of the balloon, alphabetically. A balloon without a matching row is left out, so the answer can be empty.

The file is read once, and then many questions are asked.

**Example**

```
GasLog(["mira,heron,50,25,2031-05-09",
        "mira,heron,60,20,2031-05-02",
        "joost,heron,40,10,2031-05-09",
        "mira,cloud,90,40,2031-05-09"])
usage("mira", "2031-05-01", "2031-05-31")    -> ["cloud 225", "heron 244"]
usage("mira", "2031-05-02", "2031-05-08")    -> ["heron 300"]
usage("joost", "2031-05-09", "2031-05-09")   -> ["heron 400"]
usage("mira", "2031-05-03", "2031-05-08")    -> []
```

**Constraints**

- `1 <= rows.length <= 2 * 10^4`
- Names have 1 to 10 lowercase letters. A pilot has flown at most 20 different balloons.
- `1 <= minutes, kilos <= 1000`, written without leading zeros
- Dates are valid and in the years 2000 to 2099. `first` is not later than `last`.
- `pilot` may be somebody without any rows
- At most `5000` calls of `usage`
