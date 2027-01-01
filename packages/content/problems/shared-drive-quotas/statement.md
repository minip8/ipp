A team shares one drive. Every file has a name, a size and an owner, and a name can exist only **once on the whole drive**, whoever owns the file. Each member has a quota: the total size that the files of this member may reach.

`SharedDrive(quotas)` starts an empty drive with members `0` to `quotas.length - 1`, where `quotas[i]` is the quota of member `i`. All of them are active.

**Files**

- `upload(member, name, size)` stores a new file owned by `member` and returns how much of the member's quota is then still free. It returns `-1` and changes nothing if the member is not active, the name already exists on the drive, or the file is larger than the member's free quota.
- `remove(name)` deletes the file and returns its size, or returns `-1` if there is no such file.
- `largest(prefix, count)` returns the names of the `count` largest files whose names start with `prefix`, whoever owns them: larger files first, and files of the same size in alphabetical order. If there are fewer than `count`, it returns all of them. An empty `prefix` matches every file.

**Members**

- `merge(member, leaver)` gives all files and the whole quota of `leaver` to `member`. `leaver` is not active any more and never will be again. It returns how much of `member`'s quota is then free, or returns `-1` and changes nothing if one of the two is not active or they are the same.

**Backups**

- `backup(member)` records the names and sizes of all files the member owns now, in place of any earlier backup of this member, and returns how many files it recorded. It returns `-1` if the member is not active.
- `restore(member)` first deletes **all** files the member owns now, and then stores the files of the member's backup again, with the sizes recorded there. It skips every name that now belongs to another member. It returns how many files it stored. It returns `-1` and changes nothing if the member is not active or has no backup.

A backup is not used up by `restore` and can be restored again. It takes no quota. A merge does not change `member`'s own backup, and the backup of `leaver` is lost.

**Example**

```
SharedDrive([100, 50])
upload(0, "plan", 40)      -> 60
upload(0, "photo", 30)     -> 30
upload(1, "plan", 5)       -> -1    the name exists
upload(1, "playlist", 40)  -> 10
largest("pl", 5)           -> ["plan", "playlist"]
backup(0)                  -> 2
remove("photo")            -> 30
upload(1, "photo", 10)     -> 0
restore(0)                 -> 1     only plan: photo belongs to member 1 now
merge(0, 1)                -> 60    the quota is 150, and 90 of it is used
restore(0)                 -> 2     everything is deleted, then plan and photo come back
largest("", 5)             -> ["plan", "photo"]
```

**Constraints**

- `1 <= quotas.length <= 100`, `1 <= quotas[i] <= 10^7`, `1 <= size <= 10^7`, `1 <= count <= 100`
- Names have 1 to 12 lowercase letters, and `prefix` has 0 to 12. Names are compared as in a dictionary, so `plan` comes before `plans`.
- `member` and `leaver` are between `0` and `quotas.length - 1`.
- At most `2000` calls
