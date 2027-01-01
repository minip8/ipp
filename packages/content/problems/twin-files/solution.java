import java.util.*;
import java.util.function.*;

class Solution {
    private record Group(long size, long offset, List<String> paths) {}

    public List<List<String>> findTwins(Function<String, List<String>> listDir,
                                        ToLongFunction<String> sizeOf,
                                        BiFunction<String, Long, String> readAt) {
        Map<Long, List<String>> bySize = new HashMap<>();
        Deque<String> dirs = new ArrayDeque<>(List.of("/"));
        while (!dirs.isEmpty()) {
            String folder = dirs.pop();
            for (String name : listDir.apply(folder)) {
                String path = folder + name;
                if (name.endsWith("/")) {
                    dirs.push(path);
                } else if (!name.endsWith("@")) {
                    long size = sizeOf.applyAsLong(path);
                    if (size >= 0) bySize.computeIfAbsent(size, k -> new ArrayList<>()).add(path);
                }
            }
        }

        // Files in one group have the same size and the same first `offset` characters.
        Deque<Group> todo = new ArrayDeque<>();
        bySize.forEach((size, paths) -> todo.push(new Group(size, 0, paths)));
        List<List<String>> twins = new ArrayList<>();
        while (!todo.isEmpty()) {
            Group g = todo.pop();
            if (g.paths().size() < 2) continue;
            if (g.offset() >= g.size()) {
                Collections.sort(g.paths());
                twins.add(g.paths());
                continue;
            }
            Map<String, List<String>> byBlock = new HashMap<>();
            for (String path : g.paths())
                byBlock.computeIfAbsent(readAt.apply(path, g.offset()), k -> new ArrayList<>()).add(path);
            for (List<String> same : byBlock.values()) todo.push(new Group(g.size(), g.offset() + 1000, same));
        }
        twins.sort(Comparator.comparing(group -> group.get(0)));
        return twins;
    }
}
