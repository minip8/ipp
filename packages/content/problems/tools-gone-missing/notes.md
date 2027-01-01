**Approaches**
- Expected: two facts are enough. For each tool, the last day it was seen and in which van. For each van, the days it reported, in order. A tool is missing if its last van has a report day after the tool's last day, and the first such day is the answer. Binary search finds it. O(total size + sorting).
- One pass from the newest day to the oldest does the same without a search. Keep, for each van, the day of its next report. The first time a tool comes up is its last sighting, and the van's next report, if there is one, is the day it was missed. Update the van's day after handling its report.
- Slow: for every tool, scan all reports after its last sighting. O(tools * total size).

**Why the two facts suffice**
If the tool was last seen on day `d` in van `v`, any later report of `v` is without it, or `d` would not be the last day. Where the tool was before day `d` does not matter.

**Questions a good candidate asks first**
- Does a missing report mean an empty van? (No. This is the trap in the problem.)
- Can a tool move between vans? Can it vanish and come back? (Yes to both, and then it is not missing.)
- Are the reports sorted? Can a tool be in two vans on one day? (No to both.)

**Common wrong turns**
- Comparing each day with the day before: a van that skips a day loses all its tools, and a tool that returns later is still reported.
- Calling everything missing that is absent from the last day overall. The tool's van may just not have reported that day.
- Skipping a report that lists no tools. It is the proof that the van's tools are gone.
- Returning the van's latest report day, or the day after the last sighting, in place of the first report without the tool.

**Hint ladder**
1. Take one tool. Which of its sightings matter?
2. You know where it was last seen. What could tell you that it is no longer there?
3. What do you need to store for each van to answer that quickly?

**Follow-ups**
- It is the evening of day 3 and there is no future data. What can you say? Only "missing so far": a tool can still turn up in another van, so a result may have to be withdrawn.
- Report a tool only after it has been missing for at least `K` days. Keep a waiting list with the day each tool was first missed, take a tool off when any van reports it, and publish those that have waited `K` days. Ask from which day to count, and what a larger `K` trades: fewer false alarms, later news.
- Run it every day in production. Keep only the last sighting of each tool and the waiting list, not the whole history. Ask about reports that arrive late or twice: applying a report again must change nothing, and an old report must not overwrite a newer sighting.
- A van stops reporting for good. Its tools are never called missing. Should there be a separate alarm for silent vans?
- Too much data for one machine: sightings can be split by tool, but the report days of a van are needed wherever its tools went. Join the last sightings with the vans' report days.
