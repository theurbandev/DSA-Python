Given an integer array `nums`, return the first value whose **second occurrence** appears earliest when scanning left to right. If no value repeats, return `-1`.

### Example 1
```
Input: nums = [2, 1, 3, 5, 3, 2]
Output: 3
```
`3` repeats at index 4 and `2` repeats at index 5, so `3`'s repeat comes first.

### Example 2
```
Input: nums = [1, 2, 3, 4]
Output: -1
```

### Constraints
- `0 <= nums.length <= 10^5`
- `-10^9 <= nums[i] <= 10^9`

### Follow-up
The nested-loop answer is O(n^2). Can you do it in O(n) time?
