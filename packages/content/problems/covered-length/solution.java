import java.util.*;

class Solution {
    public long coveredLength(int[][] intervals) {
        int[][] v = intervals.clone();
        Arrays.sort(v, (a, b) -> a[0] != b[0] ? Integer.compare(a[0], b[0]) : Integer.compare(a[1], b[1]));
        long total = 0, curStart = v[0][0], curEnd = v[0][1];
        for (int i = 1; i < v.length; i++) {
            if (v[i][0] > curEnd) {
                total += curEnd - curStart;
                curStart = v[i][0];
                curEnd = v[i][1];
            } else {
                curEnd = Math.max(curEnd, v[i][1]);
            }
        }
        return total + curEnd - curStart;
    }
}
