**Approaches**
- Expected: orientation tests with cross products. For a corner pair `(A, B)` and point `P`, `cross(B - A, P - A)` is positive if P is left of AB, negative if right, zero if on the line. P is inside or on the boundary when the three signs for edges AB, BC, CA are all ≥ 0 or all ≤ 0. The triangle is degenerate when `cross(B - A, C - A) == 0`. O(1) per point, exact in integer arithmetic.
- Also fine: compare areas, `area(PAB) + area(PBC) + area(PCA) == area(ABC)` using doubled areas (integers, so exact). Floating-point areas or barycentric coordinates with division invite precision bugs.

**Common wrong turns**
- Overflow: coordinates up to 10^8 make each product up to 4·10^16, past 32 bits. Use 64-bit (it fits easily).
- Requiring all three signs to be strictly positive: that drops boundary points, and fails outright for a clockwise triangle unless both orientations are handled.
- Floating-point comparisons with an epsilon: unnecessary and fragile here.
- Forgetting the degenerate triangle: with three collinear corners every cross product test can pass for points on the line.

**Hint ladder**
1. Given a directed segment and a point, how can you tell which side of the line the point is on?
2. If you walk around the triangle's edges in order, where is an inside point relative to each edge?
3. Compute the sign of the cross product for each edge; what pattern of signs means inside or on the edge?

**Follow-ups**
- Convex polygon with k corners: O(k) per point, or O(log k) with a binary search on the fan from one corner.
- Non-convex polygon: ray casting (and its edge cases).
- Many triangles and many points: spatial indexing.
