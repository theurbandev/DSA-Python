Given an integer array `nums`, return `true` if any value appears more than once in the array, otherwise return `false`.

### Example 1
```
Input: nums = [1, 2, 3, 3]
Output: true
```

### Example 2
```
Input: nums = [1, 2, 3, 4]
Output: false
```

### Constraints
- `0 <= nums.length <= 10^5`
- `-10^9 <= nums[i] <= 10^9`

### Notes
A hash set gives O(1) membership checks, so one pass is O(n). Sorting first also works but costs O(n log n).
