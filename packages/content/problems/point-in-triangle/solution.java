import java.util.*;

class Solution {
    private static long cross(long ox, long oy, long px, long py, long qx, long qy) {
        return (px - ox) * (qy - oy) - (py - oy) * (qx - ox);
    }

    public boolean[] insideTriangle(int[][] triangle, int[][] points) {
        long ax = triangle[0][0], ay = triangle[0][1], bx = triangle[1][0], by = triangle[1][1];
        long cx = triangle[2][0], cy = triangle[2][1];
        boolean[] out = new boolean[points.length];
        if (cross(ax, ay, bx, by, cx, cy) == 0) return out;
        for (int i = 0; i < points.length; i++) {
            long x = points[i][0], y = points[i][1];
            long d1 = cross(ax, ay, bx, by, x, y), d2 = cross(bx, by, cx, cy, x, y), d3 = cross(cx, cy, ax, ay, x, y);
            boolean neg = d1 < 0 || d2 < 0 || d3 < 0, pos = d1 > 0 || d2 > 0 || d3 > 0;
            out[i] = !(neg && pos);
        }
        return out;
    }
}
