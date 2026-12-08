Given two strings `s` and `t`, return `true` if they are anagrams of each other, otherwise return `false`.

An anagram uses exactly the same characters, the same number of times, in any order.

### Example 1
```
Input: s = "racecar", t = "carrace"
Output: true
```

### Example 2
```
Input: s = "jar", t = "jam"
Output: false
```

### Constraints
- `0 <= s.length, t.length <= 5 * 10^4`
- `s` and `t` contain lowercase English letters.

### Notes
Count the characters of `s` in a hash map, then decrement for each character of `t`. A count that would go below zero means `t` has more of that character than `s`, so it isn't an anagram. O(n) time.
