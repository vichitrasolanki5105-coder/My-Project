const CODING_LANGUAGES = [
  {
    id: "javascript",
    label: "JavaScript",
    runtime: "Node.js",
    extension: "js",
  },
  {
    id: "python",
    label: "Python",
    runtime: "Python 3",
    extension: "py",
  },
  {
    id: "java",
    label: "Java",
    runtime: "OpenJDK",
    extension: "java",
  },
  {
    id: "cpp",
    label: "C++",
    runtime: "GCC C++17",
    extension: "cpp",
  },
];

const DIFFICULTY_RANK = { Easy: 1, Medium: 2, Hard: 3 };

const ROLE_SKILL_PRIORITIES = {
  "Frontend Developer": [
    "JavaScript",
    "React",
    "HTML",
    "CSS",
    "TypeScript",
    "DOM & Strings",
  ],
  "Backend Developer": [
    "Node.js",
    "Express",
    "APIs",
    "Databases",
    "SQL",
    "MongoDB",
    "Algorithms",
  ],
  "Full Stack Developer": [
    "JavaScript",
    "React",
    "Node.js",
    "Express",
    "SQL",
    "MongoDB",
    "Integration",
  ],
  "Java Developer": [
    "Java",
    "OOP",
    "Collections",
    "DSA",
    "Spring Boot",
    "Algorithms",
  ],
  "Python Developer": [
    "Python",
    "Data Structures",
    "Algorithms",
    "Django",
    "Flask",
    "FastAPI",
  ],
  "Data Scientist": [
    "Python",
    "SQL",
    "NumPy",
    "Pandas",
    "Data Processing",
    "Algorithms",
  ],
  "Machine Learning Engineer": [
    "Python",
    "NumPy",
    "Pandas",
    "Scikit-learn",
    "PyTorch",
    "TensorFlow",
    "ML Logic",
  ],
};

const CODING_QUESTIONS = [
  // ================= EASY =================
  {
    id: "two-sum",
    title: "Two Sum",
    difficulty: "Easy",
    topic: "Arrays & Hashing",
    roles: [
      "Frontend Developer",
      "Backend Developer",
      "Full Stack Developer",
      "Java Developer",
      "Python Developer",
    ],
    skills: ["JavaScript", "Python", "Java", "C++", "Data Structures", "Algorithms"],
    question:
      "Given an integer array nums and an integer target, find the 0-based indices of the two distinct elements whose sum equals target. Print the two indices separated by a space (smaller index first). Exactly one valid solution exists.",
    constraints: [
      "2 <= n <= 10^4",
      "-10^9 <= nums[i], target <= 10^9",
      "Input format: Line 1 = n, Line 2 = n space-separated integers, Line 3 = target",
    ],
    examples: [
      {
        input: "4\n2 7 11 15\n9",
        output: "0 1",
        explanation: "nums[0] + nums[1] = 2 + 7 = 9.",
      },
      {
        input: "3\n3 2 4\n6",
        output: "1 2",
        explanation: "nums[1] + nums[2] = 2 + 4 = 6.",
      },
    ],
    testCases: [
      { input: "4\n2 7 11 15\n9", expectedOutput: "0 1", isHidden: false },
      { input: "3\n3 2 4\n6", expectedOutput: "1 2", isHidden: false },
      { input: "2\n3 3\n6", expectedOutput: "0 1", isHidden: true },
      { input: "5\n-1 -2 -3 -4 -5\n-8", expectedOutput: "2 4", isHidden: true },
    ],
    starterCode: {
      javascript: `const fs = require("fs");
const tokens = fs.readFileSync(0, "utf8").trim().split(/\\s+/);
const n = Number(tokens[0]);
const nums = tokens.slice(1, 1 + n).map(Number);
const target = Number(tokens[1 + n]);

function twoSum(nums, target) {
  // Write your O(n) hash map solution here
  return [];
}

const ans = twoSum(nums, target);
console.log(ans.join(" "));`,
      python: `import sys

data = sys.stdin.read().strip().split()
n = int(data[0])
nums = list(map(int, data[1:1 + n]))
target = int(data[1 + n])

def two_sum(nums, target):
    # Write your O(n) hash map solution here
    return [0, 1]

ans = two_sum(nums, target)
print(f"{ans[0]} {ans[1]}")`,
      java: `import java.util.*;

public class Main {
    public static int[] twoSum(int[] nums, int target) {
        // Write your O(n) hash map solution here
        return new int[]{0, 1};
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = sc.nextInt();
        int target = sc.nextInt();
        int[] ans = twoSum(nums, target);
        System.out.println(ans[0] + " " + ans[1]);
    }
}`,
      cpp: `#include <iostream>
#include <vector>
#include <unordered_map>
using namespace std;

vector<int> twoSum(const vector<int>& nums, int target) {
    // Write your O(n) hash map solution here
    return {0, 1};
}

int main() {
    int n, target;
    if (!(cin >> n)) return 0;
    vector<int> nums(n);
    for (int i = 0; i < n; ++i) cin >> nums[i];
    cin >> target;
    vector<int> ans = twoSum(nums, target);
    cout << ans[0] << " " << ans[1] << endl;
    return 0;
}`,
    },
  },
  {
    id: "valid-parentheses",
    title: "Valid Parentheses",
    difficulty: "Easy",
    topic: "Stack & Strings",
    roles: [
      "Frontend Developer",
      "Backend Developer",
      "Full Stack Developer",
      "Java Developer",
      "Python Developer",
    ],
    skills: ["JavaScript", "HTML", "React", "Java", "Python", "Data Structures"],
    question:
      "Given a string s containing only the characters '(', ')', '{', '}', '[' and ']', determine if the input string has valid balanced brackets. Print true if valid, otherwise false.",
    constraints: [
      "1 <= s.length <= 10^4",
      "s consists only of parentheses characters '()[]{}'",
      "Input format: Single line containing string s",
    ],
    examples: [
      {
        input: "()[]{}",
        output: "true",
        explanation: "Every bracket opens and closes in order.",
      },
      {
        input: "(]",
        output: "false",
        explanation: "'(' cannot be closed by ']'.",
      },
    ],
    testCases: [
      { input: "()[]{}", expectedOutput: "true", isHidden: false },
      { input: "(]", expectedOutput: "false", isHidden: false },
      { input: "([{}])", expectedOutput: "true", isHidden: true },
      { input: "(((", expectedOutput: "false", isHidden: true },
    ],
    starterCode: {
      javascript: `const fs = require("fs");
const s = fs.readFileSync(0, "utf8").trim();

function isValid(s) {
  // Write your stack solution here
  return false;
}

console.log(isValid(s) ? "true" : "false");`,
      python: `import sys
s = sys.stdin.read().strip()

def is_valid(s: str) -> bool:
    # Write your stack solution here
    return False

print("true" if is_valid(s) else "false")`,
      java: `import java.util.*;

public class Main {
    public static boolean isValid(String s) {
        // Write your stack solution here
        return false;
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        String s = sc.hasNext() ? sc.next() : "";
        System.out.println(isValid(s) ? "true" : "false");
    }
}`,
      cpp: `#include <iostream>
#include <string>
#include <stack>
using namespace std;

bool isValid(const string& s) {
    // Write your stack solution here
    return false;
}

int main() {
    string s;
    cin >> s;
    cout << (isValid(s) ? "true" : "false") << endl;
    return 0;
}`,
    },
  },
  {
    id: "binary-search-target",
    title: "Binary Search",
    difficulty: "Easy",
    topic: "Binary Search",
    roles: [
      "Java Developer",
      "Python Developer",
      "Backend Developer",
      "Data Scientist",
      "Machine Learning Engineer",
    ],
    skills: ["Algorithms", "Data Structures", "Python", "Java", "C++"],
    question:
      "Given a sorted ascending array of n distinct integers and a target integer, return the 0-based index of target if found, otherwise print -1.",
    constraints: [
      "1 <= n <= 10^4",
      "Array is strictly sorted in ascending order",
      "Input format: Line 1 = n, Line 2 = n sorted integers, Line 3 = target",
    ],
    examples: [
      {
        input: "6\n-1 0 3 5 9 12\n9",
        output: "4",
        explanation: "9 exists at index 4.",
      },
      {
        input: "6\n-1 0 3 5 9 12\n2",
        output: "-1",
        explanation: "2 does not exist.",
      },
    ],
    testCases: [
      { input: "6\n-1 0 3 5 9 12\n9", expectedOutput: "4", isHidden: false },
      { input: "6\n-1 0 3 5 9 12\n2", expectedOutput: "-1", isHidden: false },
      { input: "1\n5\n5", expectedOutput: "0", isHidden: true },
      { input: "5\n1 3 5 7 9\n1", expectedOutput: "0", isHidden: true },
    ],
    starterCode: {
      javascript: `const fs = require("fs");
const tokens = fs.readFileSync(0, "utf8").trim().split(/\\s+/);
const n = Number(tokens[0]);
const nums = tokens.slice(1, 1 + n).map(Number);
const target = Number(tokens[1 + n]);

function binarySearch(nums, target) {
  // Write your O(log n) solution here
  return -1;
}

console.log(binarySearch(nums, target));`,
      python: `import sys
data = sys.stdin.read().strip().split()
n = int(data[0])
nums = list(map(int, data[1:1 + n]))
target = int(data[1 + n])

def binary_search(nums, target):
    # Write your O(log n) solution here
    return -1

print(binary_search(nums, target))`,
      java: `import java.util.*;

public class Main {
    public static int binarySearch(int[] nums, int target) {
        // Write your O(log n) solution here
        return -1;
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = sc.nextInt();
        int target = sc.nextInt();
        System.out.println(binarySearch(nums, target));
    }
}`,
      cpp: `#include <iostream>
#include <vector>
using namespace std;

int binarySearch(const vector<int>& nums, int target) {
    // Write your O(log n) solution here
    return -1;
}

int main() {
    int n, target;
    if (!(cin >> n)) return 0;
    vector<int> nums(n);
    for (int i = 0; i < n; ++i) cin >> nums[i];
    cin >> target;
    cout << binarySearch(nums, target) << endl;
    return 0;
}`,
    },
  },
  {
    id: "palindrome-number-check",
    title: "Valid Alphanumeric Palindrome",
    difficulty: "Easy",
    topic: "Two Pointers",
    roles: [
      "Frontend Developer",
      "Full Stack Developer",
      "Python Developer",
      "Java Developer",
    ],
    skills: ["JavaScript", "HTML", "CSS", "Python", "Java", "Algorithms"],
    question:
      "Given a line of text s, determine whether it is a palindrome considering only alphanumeric characters and ignoring letter case. Print true or false.",
    constraints: [
      "1 <= s.length <= 10^4",
      "Input format: Single line string s (may contain spaces and punctuation)",
    ],
    examples: [
      {
        input: "A man, a plan, a canal: Panama",
        output: "true",
        explanation:
          "After keeping alphanumeric lowercase chars: amanaplanacanalpanama.",
      },
      {
        input: "race a car",
        output: "false",
        explanation: "raceacar is not a palindrome.",
      },
    ],
    testCases: [
      {
        input: "A man, a plan, a canal: Panama",
        expectedOutput: "true",
        isHidden: false,
      },
      { input: "race a car", expectedOutput: "false", isHidden: false },
      { input: " ", expectedOutput: "true", isHidden: true },
      { input: "0P", expectedOutput: "false", isHidden: true },
    ],
    starterCode: {
      javascript: `const fs = require("fs");
const s = fs.readFileSync(0, "utf8").replace(/\\r?\\n$/, "");

function isPalindrome(s) {
  // Write your two-pointer solution here
  return false;
}

console.log(isPalindrome(s) ? "true" : "false");`,
      python: `import sys
s = sys.stdin.read().rstrip("\\r\\n")

def is_palindrome(s: str) -> bool:
    # Write your two-pointer solution here
    return False

print("true" if is_palindrome(s) else "false")`,
      java: `import java.util.*;

public class Main {
    public static boolean isPalindrome(String s) {
        // Write your two-pointer solution here
        return false;
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        String s = sc.hasNextLine() ? sc.nextLine() : "";
        System.out.println(isPalindrome(s) ? "true" : "false");
    }
}`,
      cpp: `#include <iostream>
#include <string>
#include <cctype>
using namespace std;

bool isPalindrome(const string& s) {
    // Write your two-pointer solution here
    return false;
}

int main() {
    string s;
    getline(cin, s);
    cout << (isPalindrome(s) ? "true" : "false") << endl;
    return 0;
}`,
    },
  },

  // ================= MEDIUM =================
  {
    id: "maximum-subarray-sum",
    title: "Maximum Subarray Sum",
    difficulty: "Medium",
    topic: "Dynamic Programming / Kadane",
    roles: [
      "Data Scientist",
      "Machine Learning Engineer",
      "Backend Developer",
      "Python Developer",
      "Java Developer",
      "Full Stack Developer",
    ],
    skills: [
      "Python",
      "NumPy",
      "Pandas",
      "Algorithms",
      "Data Structures",
      "Java",
      "C++",
    ],
    question:
      "Given an integer array nums of length n, find the contiguous subarray (containing at least one element) that has the largest sum and print that maximum sum.",
    constraints: [
      "1 <= n <= 10^5",
      "-10^4 <= nums[i] <= 10^4",
      "Input format: Line 1 = n, Line 2 = n space-separated integers",
    ],
    examples: [
      {
        input: "9\n-2 1 -3 4 -1 2 1 -5 4",
        output: "6",
        explanation: "Subarray [4, -1, 2, 1] has the largest sum 6.",
      },
      { input: "1\n1", output: "1", explanation: "Single element array." },
    ],
    testCases: [
      { input: "9\n-2 1 -3 4 -1 2 1 -5 4", expectedOutput: "6", isHidden: false },
      { input: "1\n1", expectedOutput: "1", isHidden: false },
      { input: "5\n-5 -2 -3 -1 -4", expectedOutput: "-1", isHidden: true },
      { input: "5\n5 4 -1 7 8", expectedOutput: "23", isHidden: true },
    ],
    starterCode: {
      javascript: `const fs = require("fs");
const tokens = fs.readFileSync(0, "utf8").trim().split(/\\s+/);
const n = Number(tokens[0]);
const nums = tokens.slice(1, 1 + n).map(Number);

function maxSubArray(nums) {
  // Implement Kadane's algorithm
  return 0;
}

console.log(maxSubArray(nums));`,
      python: `import sys
data = sys.stdin.read().strip().split()
n = int(data[0])
nums = list(map(int, data[1:1 + n]))

def max_sub_array(nums):
    # Implement Kadane's algorithm
    return 0

print(max_sub_array(nums))`,
      java: `import java.util.*;

public class Main {
    public static int maxSubArray(int[] nums) {
        // Implement Kadane's algorithm
        return 0;
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = sc.nextInt();
        System.out.println(maxSubArray(nums));
    }
}`,
      cpp: `#include <iostream>
#include <vector>
using namespace std;

int maxSubArray(const vector<int>& nums) {
    // Implement Kadane's algorithm
    return 0;
}

int main() {
    int n;
    if (!(cin >> n)) return 0;
    vector<int> nums(n);
    for (int i = 0; i < n; ++i) cin >> nums[i];
    cout << maxSubArray(nums) << endl;
    return 0;
}`,
    },
  },
  {
    id: "longest-unique-substring",
    title: "Longest Substring Without Repeating Characters",
    difficulty: "Medium",
    topic: "Sliding Window",
    roles: [
      "Frontend Developer",
      "Full Stack Developer",
      "Backend Developer",
      "Java Developer",
      "Python Developer",
    ],
    skills: [
      "JavaScript",
      "React",
      "TypeScript",
      "Node.js",
      "Python",
      "Java",
      "Algorithms",
    ],
    question:
      "Given a string s, find and print the length of the longest substring without repeating characters.",
    constraints: [
      "0 <= s.length <= 5 * 10^4",
      "s may contain ASCII letters, digits, symbols, and spaces",
      "Input format: Single line string s",
    ],
    examples: [
      { input: "abcabcbb", output: "3", explanation: "The answer is 'abc', length 3." },
      { input: "bbbbb", output: "1", explanation: "The answer is 'b', length 1." },
    ],
    testCases: [
      { input: "abcabcbb", expectedOutput: "3", isHidden: false },
      { input: "bbbbb", expectedOutput: "1", isHidden: false },
      { input: "pwwkew", expectedOutput: "3", isHidden: true },
      { input: "dvdf", expectedOutput: "3", isHidden: true },
    ],
    starterCode: {
      javascript: `const fs = require("fs");
const s = fs.readFileSync(0, "utf8").replace(/\\r?\\n$/, "");

function lengthOfLongestSubstring(s) {
  // Implement sliding window
  return 0;
}

console.log(lengthOfLongestSubstring(s));`,
      python: `import sys
s = sys.stdin.read().rstrip("\\r\\n")

def length_of_longest_substring(s: str) -> int:
    # Implement sliding window
    return 0

print(length_of_longest_substring(s))`,
      java: `import java.util.*;

public class Main {
    public static int lengthOfLongestSubstring(String s) {
        // Implement sliding window
        return 0;
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        String s = sc.hasNextLine() ? sc.nextLine() : "";
        System.out.println(lengthOfLongestSubstring(s));
    }
}`,
      cpp: `#include <iostream>
#include <string>
#include <unordered_map>
using namespace std;

int lengthOfLongestSubstring(const string& s) {
    // Implement sliding window
    return 0;
}

int main() {
    string s;
    getline(cin, s);
    cout << lengthOfLongestSubstring(s) << endl;
    return 0;
}`,
    },
  },
  {
    id: "coin-change-min",
    title: "Coin Change (Minimum Coins)",
    difficulty: "Medium",
    topic: "Dynamic Programming",
    roles: [
      "Backend Developer",
      "Java Developer",
      "Python Developer",
      "Machine Learning Engineer",
      "Full Stack Developer",
    ],
    skills: [
      "Algorithms",
      "Data Structures",
      "Python",
      "Java",
      "Node.js",
      "Machine Learning",
    ],
    question:
      "Given n coin denominations and a target amount, compute the fewest number of coins needed to make up that amount. If that amount cannot be made by any combination, print -1. You have an infinite supply of each coin.",
    constraints: [
      "1 <= n <= 12",
      "0 <= amount <= 10^4",
      "Input format: Line 1 = n, Line 2 = n coin integers, Line 3 = amount",
    ],
    examples: [
      { input: "3\n1 2 5\n11", output: "3", explanation: "11 = 5 + 5 + 1." },
      { input: "1\n2\n3", output: "-1", explanation: "3 cannot be formed from 2." },
    ],
    testCases: [
      { input: "3\n1 2 5\n11", expectedOutput: "3", isHidden: false },
      { input: "1\n2\n3", expectedOutput: "-1", isHidden: false },
      { input: "1\n1\n0", expectedOutput: "0", isHidden: true },
      { input: "3\n2 5 10\n27", expectedOutput: "4", isHidden: true },
    ],
    starterCode: {
      javascript: `const fs = require("fs");
const tokens = fs.readFileSync(0, "utf8").trim().split(/\\s+/);
const n = Number(tokens[0]);
const coins = tokens.slice(1, 1 + n).map(Number);
const amount = Number(tokens[1 + n]);

function coinChange(coins, amount) {
  // Implement bottom-up DP
  return -1;
}

console.log(coinChange(coins, amount));`,
      python: `import sys
data = sys.stdin.read().strip().split()
n = int(data[0])
coins = list(map(int, data[1:1 + n]))
amount = int(data[1 + n])

def coin_change(coins, amount):
    # Implement bottom-up DP
    return -1

print(coin_change(coins, amount))`,
      java: `import java.util.*;

public class Main {
    public static int coinChange(int[] coins, int amount) {
        // Implement bottom-up DP
        return -1;
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        int[] coins = new int[n];
        for (int i = 0; i < n; i++) coins[i] = sc.nextInt();
        int amount = sc.nextInt();
        System.out.println(coinChange(coins, amount));
    }
}`,
      cpp: `#include <iostream>
#include <vector>
using namespace std;

int coinChange(const vector<int>& coins, int amount) {
    // Implement bottom-up DP
    return -1;
}

int main() {
    int n, amount;
    if (!(cin >> n)) return 0;
    vector<int> coins(n);
    for (int i = 0; i < n; ++i) cin >> coins[i];
    cin >> amount;
    cout << coinChange(coins, amount) << endl;
    return 0;
}`,
    },
  },
  {
    id: "product-except-self",
    title: "Product of Array Except Self",
    difficulty: "Medium",
    topic: "Prefix & Suffix Arrays",
    roles: [
      "Data Scientist",
      "Machine Learning Engineer",
      "Backend Developer",
      "Python Developer",
      "Full Stack Developer",
    ],
    skills: ["NumPy", "Pandas", "Python", "JavaScript", "Java", "Algorithms"],
    question:
      "Given an integer array nums of size n, print n space-separated integers where answer[i] equals the product of all elements of nums except nums[i]. Solve in O(n) time without using division.",
    constraints: [
      "2 <= n <= 10^4",
      "Input format: Line 1 = n, Line 2 = n integers",
    ],
    examples: [
      {
        input: "4\n1 2 3 4",
        output: "24 12 8 6",
        explanation: "Prefix * suffix products.",
      },
      {
        input: "5\n-1 1 0 -3 3",
        output: "0 0 9 0 0",
        explanation: "Only index 2 is non-zero.",
      },
    ],
    testCases: [
      { input: "4\n1 2 3 4", expectedOutput: "24 12 8 6", isHidden: false },
      { input: "5\n-1 1 0 -3 3", expectedOutput: "0 0 9 0 0", isHidden: false },
      { input: "2\n5 7", expectedOutput: "7 5", isHidden: true },
      { input: "4\n2 0 4 0", expectedOutput: "0 0 0 0", isHidden: true },
    ],
    starterCode: {
      javascript: `const fs = require("fs");
const tokens = fs.readFileSync(0, "utf8").trim().split(/\\s+/);
const n = Number(tokens[0]);
const nums = tokens.slice(1, 1 + n).map(Number);

function productExceptSelf(nums) {
  // Solve in O(n) without division
  return nums.map(() => 0);
}

console.log(productExceptSelf(nums).join(" "));`,
      python: `import sys
data = sys.stdin.read().strip().split()
n = int(data[0])
nums = list(map(int, data[1:1 + n]))

def product_except_self(nums):
    # Solve in O(n) without division
    return [0] * len(nums)

res = product_except_self(nums)
print(" ".join(map(str, res)))`,
      java: `import java.util.*;

public class Main {
    public static int[] productExceptSelf(int[] nums) {
        // Solve in O(n) without division
        return new int[nums.length];
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = sc.nextInt();
        int[] res = productExceptSelf(nums);
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < n; i++) {
            if (i > 0) sb.append(" ");
            sb.append(res[i]);
        }
        System.out.println(sb.toString());
    }
}`,
      cpp: `#include <iostream>
#include <vector>
using namespace std;

vector<int> productExceptSelf(const vector<int>& nums) {
    // Solve in O(n) without division
    return vector<int>(nums.size(), 0);
}

int main() {
    int n;
    if (!(cin >> n)) return 0;
    vector<int> nums(n);
    for (int i = 0; i < n; ++i) cin >> nums[i];
    vector<int> res = productExceptSelf(nums);
    for (int i = 0; i < n; ++i) {
        if (i > 0) cout << " ";
        cout << res[i];
    }
    cout << endl;
    return 0;
}`,
    },
  },

  // ================= HARD =================
  {
    id: "trapping-rain-water",
    title: "Trapping Rain Water",
    difficulty: "Hard",
    topic: "Two Pointers",
    roles: [
      "Backend Developer",
      "Java Developer",
      "Python Developer",
      "Machine Learning Engineer",
      "Full Stack Developer",
    ],
    skills: ["Algorithms", "Data Structures", "Python", "Java", "C++", "NumPy"],
    question:
      "Given n non-negative integers representing an elevation map where the width of each bar is 1, compute how much water it can trap after raining.",
    constraints: [
      "1 <= n <= 2 * 10^4",
      "0 <= height[i] <= 10^5",
      "Input format: Line 1 = n, Line 2 = n non-negative integers",
    ],
    examples: [
      {
        input: "12\n0 1 0 2 1 0 1 3 2 1 2 1",
        output: "6",
        explanation: "Total trapped rainwater is 6 units.",
      },
      {
        input: "6\n4 2 0 3 2 5",
        output: "9",
        explanation: "Total trapped rainwater is 9 units.",
      },
    ],
    testCases: [
      {
        input: "12\n0 1 0 2 1 0 1 3 2 1 2 1",
        expectedOutput: "6",
        isHidden: false,
      },
      { input: "6\n4 2 0 3 2 5", expectedOutput: "9", isHidden: false },
      { input: "4\n1 2 3 4", expectedOutput: "0", isHidden: true },
      { input: "5\n5 0 0 0 5", expectedOutput: "15", isHidden: true },
    ],
    starterCode: {
      javascript: `const fs = require("fs");
const tokens = fs.readFileSync(0, "utf8").trim().split(/\\s+/);
const n = Number(tokens[0]);
const height = tokens.slice(1, 1 + n).map(Number);

function trap(height) {
  // Implement O(n) two-pointer solution
  return 0;
}

console.log(trap(height));`,
      python: `import sys
data = sys.stdin.read().strip().split()
n = int(data[0])
height = list(map(int, data[1:1 + n]))

def trap(height):
    # Implement O(n) two-pointer solution
    return 0

print(trap(height))`,
      java: `import java.util.*;

public class Main {
    public static int trap(int[] height) {
        // Implement O(n) two-pointer solution
        return 0;
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        int[] height = new int[n];
        for (int i = 0; i < n; i++) height[i] = sc.nextInt();
        System.out.println(trap(height));
    }
}`,
      cpp: `#include <iostream>
#include <vector>
using namespace std;

int trap(const vector<int>& height) {
    // Implement O(n) two-pointer solution
    return 0;
}

int main() {
    int n;
    if (!(cin >> n)) return 0;
    vector<int> height(n);
    for (int i = 0; i < n; ++i) cin >> height[i];
    cout << trap(height) << endl;
    return 0;
}`,
    },
  },
  {
    id: "edit-distance",
    title: "Edit Distance (Levenshtein)",
    difficulty: "Hard",
    topic: "Dynamic Programming",
    roles: [
      "Data Scientist",
      "Machine Learning Engineer",
      "Python Developer",
      "Backend Developer",
      "Java Developer",
    ],
    skills: [
      "Machine Learning",
      "Deep Learning",
      "Python",
      "Algorithms",
      "SQL",
      "PyTorch",
      "TensorFlow",
    ],
    question:
      "Given two strings word1 and word2, print the minimum number of operations (insert a character, delete a character, or replace a character) required to convert word1 to word2.",
    constraints: [
      "0 <= word1.length, word2.length <= 500",
      "Input format: Line 1 = word1, Line 2 = word2",
    ],
    examples: [
      { input: "horse\nros", output: "3", explanation: "horse -> rorse -> rose -> ros." },
      { input: "intention\nexecution", output: "5", explanation: "Requires 5 edits." },
    ],
    testCases: [
      { input: "horse\nros", expectedOutput: "3", isHidden: false },
      { input: "intention\nexecution", expectedOutput: "5", isHidden: false },
      { input: "abc\nabc", expectedOutput: "0", isHidden: true },
      { input: "kitten\nsitting", expectedOutput: "3", isHidden: true },
    ],
    starterCode: {
      javascript: `const fs = require("fs");
const lines = fs.readFileSync(0, "utf8").split(/\\r?\\n/);
const word1 = (lines[0] || "").trim();
const word2 = (lines[1] || "").trim();

function minDistance(word1, word2) {
  // Implement 2D/1D DP
  return 0;
}

console.log(minDistance(word1, word2));`,
      python: `import sys
lines = sys.stdin.read().splitlines()
word1 = lines[0].strip() if len(lines) > 0 else ""
word2 = lines[1].strip() if len(lines) > 1 else ""

def min_distance(word1: str, word2: str) -> int:
    # Implement 2D/1D DP
    return 0

print(min_distance(word1, word2))`,
      java: `import java.util.*;

public class Main {
    public static int minDistance(String word1, String word2) {
        // Implement 2D/1D DP
        return 0;
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        String w1 = sc.hasNextLine() ? sc.nextLine().trim() : "";
        String w2 = sc.hasNextLine() ? sc.nextLine().trim() : "";
        System.out.println(minDistance(w1, w2));
    }
}`,
      cpp: `#include <iostream>
#include <string>
#include <vector>
using namespace std;

int minDistance(const string& word1, const string& word2) {
    // Implement 2D/1D DP
    return 0;
}

int main() {
    string w1, w2;
    getline(cin, w1);
    getline(cin, w2);
    cout << minDistance(w1, w2) << endl;
    return 0;
}`,
    },
  },
  {
    id: "longest-valid-parentheses",
    title: "Longest Valid Parentheses",
    difficulty: "Hard",
    topic: "Stack & Dynamic Programming",
    roles: [
      "Frontend Developer",
      "Full Stack Developer",
      "Java Developer",
      "Backend Developer",
    ],
    skills: ["JavaScript", "React", "TypeScript", "Java", "Algorithms", "Data Structures"],
    question:
      "Given a string containing just the characters '(' and ')', print the length of the longest valid (well-formed) parentheses substring.",
    constraints: [
      "0 <= s.length <= 3 * 10^4",
      "Input format: Single line string s",
    ],
    examples: [
      { input: "(()", output: "2", explanation: "Longest valid substring is '()'." },
      { input: ")()())", output: "4", explanation: "Longest valid substring is '()()'." },
    ],
    testCases: [
      { input: "(()", expectedOutput: "2", isHidden: false },
      { input: ")()())", expectedOutput: "4", isHidden: false },
      { input: "()(())", expectedOutput: "6", isHidden: true },
      { input: "(((", expectedOutput: "0", isHidden: true },
    ],
    starterCode: {
      javascript: `const fs = require("fs");
const s = fs.readFileSync(0, "utf8").trim();

function longestValidParentheses(s) {
  // Implement O(n) stack or DP solution
  return 0;
}

console.log(longestValidParentheses(s));`,
      python: `import sys
s = sys.stdin.read().strip()

def longest_valid_parentheses(s: str) -> int:
    # Implement O(n) stack or DP solution
    return 0

print(longest_valid_parentheses(s))`,
      java: `import java.util.*;

public class Main {
    public static int longestValidParentheses(String s) {
        // Implement O(n) stack or DP solution
        return 0;
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        String s = sc.hasNext() ? sc.next() : "";
        System.out.println(longestValidParentheses(s));
    }
}`,
      cpp: `#include <iostream>
#include <string>
#include <stack>
using namespace std;

int longestValidParentheses(const string& s) {
    // Implement O(n) stack or DP solution
    return 0;
}

int main() {
    string s;
    cin >> s;
    cout << longestValidParentheses(s) << endl;
    return 0;
}`,
    },
  },
  {
    id: "largest-rectangle-histogram",
    title: "Largest Rectangle in Histogram",
    difficulty: "Hard",
    topic: "Monotonic Stack",
    roles: [
      "Data Scientist",
      "Machine Learning Engineer",
      "Backend Developer",
      "Java Developer",
      "Python Developer",
    ],
    skills: ["Algorithms", "Data Structures", "Python", "NumPy", "C++", "Java"],
    question:
      "Given an array of integers heights representing the histogram's bar height where the width of each bar is 1, print the area of the largest rectangle in the histogram.",
    constraints: [
      "1 <= n <= 10^5",
      "0 <= heights[i] <= 10^4",
      "Input format: Line 1 = n, Line 2 = n integers",
    ],
    examples: [
      {
        input: "6\n2 1 5 6 2 3",
        output: "10",
        explanation: "Bars of height 5 and 6 form area 10.",
      },
      { input: "2\n2 4", output: "4", explanation: "Largest rectangle area is 4." },
    ],
    testCases: [
      { input: "6\n2 1 5 6 2 3", expectedOutput: "10", isHidden: false },
      { input: "2\n2 4", expectedOutput: "4", isHidden: false },
      { input: "1\n9", expectedOutput: "9", isHidden: true },
      { input: "5\n1 1 1 1 1", expectedOutput: "5", isHidden: true },
    ],
    starterCode: {
      javascript: `const fs = require("fs");
const tokens = fs.readFileSync(0, "utf8").trim().split(/\\s+/);
const n = Number(tokens[0]);
const heights = tokens.slice(1, 1 + n).map(Number);

function largestRectangleArea(heights) {
  // Implement O(n) monotonic stack solution
  return 0;
}

console.log(largestRectangleArea(heights));`,
      python: `import sys
data = sys.stdin.read().strip().split()
n = int(data[0])
heights = list(map(int, data[1:1 + n]))

def largest_rectangle_area(heights):
    # Implement O(n) monotonic stack solution
    return 0

print(largest_rectangle_area(heights))`,
      java: `import java.util.*;

public class Main {
    public static int largestRectangleArea(int[] heights) {
        // Implement O(n) monotonic stack solution
        return 0;
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        int[] heights = new int[n];
        for (int i = 0; i < n; i++) heights[i] = sc.nextInt();
        System.out.println(largestRectangleArea(heights));
    }
}`,
      cpp: `#include <iostream>
#include <vector>
#include <stack>
using namespace std;

int largestRectangleArea(const vector<int>& heights) {
    // Implement O(n) monotonic stack solution
    return 0;
}

int main() {
    int n;
    if (!(cin >> n)) return 0;
    vector<int> heights(n);
    for (int i = 0; i < n; ++i) cin >> heights[i];
    cout << largestRectangleArea(heights) << endl;
    return 0;
}`,
    },
  },
];

const DEFAULT_STARTER_CODE = {
  javascript: `const fs = require("fs");
const input = fs.readFileSync(0, "utf8").trim();

function solve(data) {
  // Write your solution here
  return "";
}

console.log(solve(input));`,
  python: `import sys

def solve():
    data = sys.stdin.read().strip()
    # Write your solution here
    pass

if __name__ == "__main__":
    solve()`,
  java: `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
    }
}`,
  cpp: `#include <iostream>
using namespace std;

int main() {
    // Write your solution here
    return 0;
}`,
};

function normalizeLanguage(language) {
  const raw = String(language || "javascript").trim().toLowerCase();
  if (raw === "js" || raw === "node" || raw === "javascript") return "javascript";
  if (raw === "py" || raw === "python" || raw === "python3") return "python";
  if (raw === "java") return "java";
  if (raw === "cpp" || raw === "c++") return "cpp";
  return "javascript";
}

function expandSingleLineBraceCode(code, indentStr = "    ") {
  let out = "";
  let indentLevel = 0;
  let parenDepth = 0;
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  let escaped = false;

  const trimTrailingSpaces = () => {
    out = out.replace(/[ \t]+$/, "");
  };

  const appendNewline = (level) => {
    trimTrailingSpaces();
    out += "\n" + indentStr.repeat(Math.max(0, level));
  };

  for (let i = 0; i < code.length; i += 1) {
    const ch = code[i];

    if (escaped) {
      out += ch;
      escaped = false;
      continue;
    }

    if (ch === "\\" && (inSingle || inDouble || inTemplate)) {
      out += ch;
      escaped = true;
      continue;
    }

    if (ch === "'" && !inDouble && !inTemplate) {
      inSingle = !inSingle;
      out += ch;
      continue;
    }
    if (ch === '"' && !inSingle && !inTemplate) {
      inDouble = !inDouble;
      out += ch;
      continue;
    }
    if (ch === "`" && !inSingle && !inDouble) {
      inTemplate = !inTemplate;
      out += ch;
      continue;
    }

    if (inSingle || inDouble || inTemplate) {
      out += ch;
      continue;
    }

    if (ch === "(") {
      parenDepth += 1;
      out += ch;
      continue;
    }

    if (ch === ")") {
      parenDepth = Math.max(0, parenDepth - 1);
      out += ch;
      continue;
    }

    if (ch === "{") {
      trimTrailingSpaces();
      if (out.length > 0 && !out.endsWith("\n")) {
        out += " ";
      }
      out += "{";
      indentLevel += 1;
      appendNewline(indentLevel);
      while (code[i + 1] === " " || code[i + 1] === "\t") {
        i += 1;
      }
      continue;
    }

    if (ch === "}") {
      indentLevel = Math.max(0, indentLevel - 1);
      appendNewline(indentLevel);
      out += "}";
      if (code[i + 1] && code[i + 1] !== ";" && code[i + 1] !== ",") {
        appendNewline(indentLevel);
        while (code[i + 1] === " " || code[i + 1] === "\t") {
          i += 1;
        }
      }
      continue;
    }

    if (ch === ";" && parenDepth === 0) {
      out += ";";
      appendNewline(indentLevel);
      while (code[i + 1] === " " || code[i + 1] === "\t") {
        i += 1;
      }
      continue;
    }

    out += ch;
  }

  return out
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function formatStarterCode(rawCode, language = "javascript") {
  const normLang = normalizeLanguage(language);
  const indent = normLang === "javascript" ? "  " : "    ";
  if (typeof rawCode !== "string" || !rawCode.trim()) {
    return DEFAULT_STARTER_CODE[normLang] || DEFAULT_STARTER_CODE.javascript;
  }

  let normalized = rawCode.replace(/\r\n?/g, "\n").trim();

  // Recover double-escaped literal newlines from LLM JSON strings
  if (!normalized.includes("\n") && normalized.includes("\\n")) {
    normalized = normalized
      .replace(/\\r\\n/g, "\n")
      .replace(/\\n/g, "\n")
      .replace(/\\t/g, indent);
  }

  // Expand compacted single-line C-family starter code onto indented lines
  if (
    !normalized.includes("\n") &&
    normLang !== "python" &&
    (normalized.includes("{") || normalized.includes(";"))
  ) {
    normalized = expandSingleLineBraceCode(normalized, indent);
  }

  return normalized;
}

function getCodingQuestionById(id) {
  return CODING_QUESTIONS.find((q) => q.id === id) || null;
}

function sanitizeCodingQuestionForClient(question) {
  const rawStarter = question.starterCode || {};
  return {
    id: question.id || question.challengeId,
    title: question.title,
    difficulty: question.difficulty,
    topic: question.topic,
    question: question.question,
    constraints: Array.isArray(question.constraints) ? question.constraints : [],
    examples: Array.isArray(question.examples) ? question.examples : [],
    sampleTestCases: (question.testCases || [])
      .filter((tc) => !tc.isHidden)
      .map((tc) => ({
        input: tc.input,
        expectedOutput: tc.expectedOutput,
      })),
    totalTestCasesCount: (question.testCases || []).length,
    starterCode: {
      javascript: formatStarterCode(rawStarter.javascript, "javascript"),
      python: formatStarterCode(rawStarter.python, "python"),
      java: formatStarterCode(rawStarter.java, "java"),
      cpp: formatStarterCode(rawStarter.cpp, "cpp"),
    },
    resumeBased: Boolean(question.resumeBased),
  };
}

function getCodingQuestionsForSetup({
  role = "Full Stack Developer",
  difficulty = "Medium",
  totalQuestions = 3,
  resumeSkills = [],
  excludedTitles = [],
} = {}) {
  const count = Math.min(
    Math.max(Number(totalQuestions) || 3, 1),
    CODING_QUESTIONS.length
  );
  const normDiff = String(difficulty || "Medium").trim().toLowerCase();
  const excludedSet = new Set(
    (excludedTitles || []).map((t) => String(t || "").trim().toLowerCase())
  );
  const skillSet = new Set(
    (resumeSkills || []).map((s) => String(s || "").trim().toLowerCase())
  );

  const freshPool = CODING_QUESTIONS.filter(
    (q) => !excludedSet.has(q.title.toLowerCase())
  );
  const candidatePool =
    freshPool.length >= count
      ? freshPool
      : [
        ...freshPool,
        ...CODING_QUESTIONS.filter((q) => excludedSet.has(q.title.toLowerCase())),
      ];

  const scoreRelevance = (q) => {
    let score = 0;
    if (q.difficulty.toLowerCase() === normDiff) score += 10;
    if ((q.roles || []).includes(role)) score += 6;
    for (const s of q.skills || []) {
      if (skillSet.has(s.toLowerCase())) score += 3;
    }
    score += Math.random() * 1.5;
    return score;
  };

  const ranked = [...candidatePool]
    .sort((a, b) => scoreRelevance(b) - scoreRelevance(a))
    .slice(0, count);

  // Progressive difficulty ordering (Easy -> Medium -> Hard)
  ranked.sort(
    (a, b) =>
      (DIFFICULTY_RANK[a.difficulty] || 2) - (DIFFICULTY_RANK[b.difficulty] || 2)
  );

  return ranked.map(sanitizeCodingQuestionForClient);
}

module.exports = {
  CODING_LANGUAGES,
  CODING_QUESTIONS,
  ROLE_SKILL_PRIORITIES,
  DIFFICULTY_RANK,
  normalizeLanguage,
  formatStarterCode,
  getCodingQuestionById,
  sanitizeCodingQuestionForClient,
  getCodingQuestionsForSetup,
};

