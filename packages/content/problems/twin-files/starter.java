import java.util.*;
import java.util.function.*;

class Solution {
    // Returns the groups of files with identical contents.
    //   listDir.apply(dir)          names in a directory: "name/" is a directory, "name@" a link
    //   sizeOf.applyAsLong(path)    size of a file, or -1 if it cannot be opened
    //   readAt.apply(path, offset)  up to 1,000 characters of a file, starting at offset
    public List<List<String>> findTwins(Function<String, List<String>> listDir,
                                        ToLongFunction<String> sizeOf,
                                        BiFunction<String, Long, String> readAt) {
        return new ArrayList<>();
    }
}
