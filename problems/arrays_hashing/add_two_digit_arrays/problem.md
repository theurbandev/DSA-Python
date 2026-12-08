You are given two non-empty arrays `a` and `b`. Each one holds the digits of a non-negative integer, most significant digit first. Return the digits of their sum in the same format.

Don't convert the arrays to integers. Add them digit by digit from the right, carrying as you go.

### Example 1
```
Input: a = [3, 5, 9], b = [2, 5, 1]
Output: [6, 1, 0]
```
359 + 251 = 610.

### Example 2
```
Input: a = [9, 9], b = [1]
Output: [1, 0, 0]
```

### Constraints
- `1 <= a.length, b.length <= 10^4`
- `0 <= a[i], b[i] <= 9`
- Neither number has leading zeros, except the number `0` itself.
