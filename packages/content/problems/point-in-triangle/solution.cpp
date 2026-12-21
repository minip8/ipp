#include <bits/stdc++.h>
using namespace std;

class Solution {
    static long long cross(long long ox, long long oy, long long px, long long py, long long qx, long long qy) {
        return (px - ox) * (qy - oy) - (py - oy) * (qx - ox);
    }

public:
    vector<bool> insideTriangle(vector<vector<int>>& triangle, vector<vector<int>>& points) {
        long long ax = triangle[0][0], ay = triangle[0][1], bx = triangle[1][0], by = triangle[1][1];
        long long cx = triangle[2][0], cy = triangle[2][1];
        vector<bool> out(points.size(), false);
        if (cross(ax, ay, bx, by, cx, cy) == 0) return out;
        for (size_t i = 0; i < points.size(); i++) {
            long long x = points[i][0], y = points[i][1];
            long long d1 = cross(ax, ay, bx, by, x, y), d2 = cross(bx, by, cx, cy, x, y), d3 = cross(cx, cy, ax, ay, x, y);
            bool neg = d1 < 0 || d2 < 0 || d3 < 0, pos = d1 > 0 || d2 > 0 || d3 > 0;
            out[i] = !(neg && pos);
        }
        return out;
    }
};
