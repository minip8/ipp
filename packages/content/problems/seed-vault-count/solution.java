import java.util.*;
import java.util.function.*;

class Solution {
    public long countSeeds(int[] levels, ToIntFunction<int[]> peek) {
        for (int size : levels) if (size == 0) return 0;
        int[] address = new int[levels.length];
        long total = 0;
        while (true) {
            total += peek.applyAsInt(address);
            int d = levels.length - 1;
            while (d >= 0 && address[d] == levels[d] - 1) address[d--] = 0;
            if (d < 0) return total;
            address[d]++;
        }
    }
}
