import java.util.*;
import java.util.function.*;

class Solution {
    public int[] findLocalMinimum(int rows, int cols, IntBinaryOperator at) {
        int lo = 0, hi = cols - 1;
        while (true) {
            int j = lo + (hi - lo) / 2;
            int r = 0, v = at.applyAsInt(0, j);
            for (int i = 1; i < rows; i++) {
                int x = at.applyAsInt(i, j);
                if (x < v) { v = x; r = i; }
            }
            if (j > 0 && at.applyAsInt(r, j - 1) < v) hi = j - 1;
            else if (j < cols - 1 && at.applyAsInt(r, j + 1) < v) lo = j + 1;
            else return new int[] {r, j};
        }
    }
}
