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
      { input: "2\n3 3\n6", expectedOutput: "0 1", isHidden: false },
      { input: "5\n-1 -2 -3 -4 -5\n-8", expectedOutput: "2 4", isHidden: true },
      { input: "4\n0 4 3 0\n0", expectedOutput: "0 3", isHidden: true },
      { input: "5\n-3 4 3 90 1\n0", expectedOutput: "0 2", isHidden: true },
      { input: "6\n1 5 8 12 19 25\n37", expectedOutput: "3 5", isHidden: true },
      { input: "4\n10 -5 15 20\n15", expectedOutput: "1 3", isHidden: true },
      { input: "7\n100 200 300 400 500 600 700\n1300", expectedOutput: "5 6", isHidden: true },
      { input: "3\n-10 25 15\n5", expectedOutput: "0 2", isHidden: true },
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
      { input: "([{}])", expectedOutput: "true", isHidden: false },
      { input: "(((", expectedOutput: "false", isHidden: true },
      { input: "([)]", expectedOutput: "false", isHidden: true },
      { input: "{[()()]}", expectedOutput: "true", isHidden: true },
      { input: "]", expectedOutput: "false", isHidden: true },
      { input: "((((((((()))))))))", expectedOutput: "true", isHidden: true },
      { input: "{[(])}", expectedOutput: "false", isHidden: true },
      { input: "([]{})[()]", expectedOutput: "true", isHidden: true },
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
      { input: "1\n5\n5", expectedOutput: "0", isHidden: false },
      { input: "5\n1 3 5 7 9\n1", expectedOutput: "0", isHidden: true },
      { input: "5\n1 3 5 7 9\n9", expectedOutput: "4", isHidden: true },
      { input: "1\n7\n2", expectedOutput: "-1", isHidden: true },
      { input: "7\n-20 -10 -3 0 4 15 30\n-3", expectedOutput: "2", isHidden: true },
      { input: "8\n2 4 6 8 10 12 14 16\n100", expectedOutput: "-1", isHidden: true },
      { input: "4\n-50 -25 0 25\n-50", expectedOutput: "0", isHidden: true },
      { input: "6\n10 20 30 40 50 60\n40", expectedOutput: "3", isHidden: true },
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
      { input: "A man, a plan, a canal: Panama", expectedOutput: "true", isHidden: false },
      { input: "race a car", expectedOutput: "false", isHidden: false },
      { input: " ", expectedOutput: "true", isHidden: false },
      { input: "0P", expectedOutput: "false", isHidden: true },
      { input: "Was it a car or a cat I saw?", expectedOutput: "true", isHidden: true },
      { input: "No 'x' in Nixon", expectedOutput: "true", isHidden: true },
      { input: "12321", expectedOutput: "true", isHidden: true },
      { input: "123ab321", expectedOutput: "false", isHidden: true },
      { input: "Madam, I'm Adam!", expectedOutput: "true", isHidden: true },
      { input: "ab@a", expectedOutput: "true", isHidden: true },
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
      { input: "5\n-5 -2 -3 -1 -4", expectedOutput: "-1", isHidden: false },
      { input: "5\n5 4 -1 7 8", expectedOutput: "23", isHidden: true },
      { input: "1\n-7", expectedOutput: "-7", isHidden: true },
      { input: "6\n0 0 0 0 0 0", expectedOutput: "0", isHidden: true },
      { input: "6\n10 -20 15 10 -5 12", expectedOutput: "32", isHidden: true },
      { input: "4\n-2 10 -3 4", expectedOutput: "11", isHidden: true },
      { input: "7\n3 -2 5 -1 2 -8 6", expectedOutput: "7", isHidden: true },
      { input: "3\n-1 0 -2", expectedOutput: "0", isHidden: true },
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
      { input: "pwwkew", expectedOutput: "3", isHidden: false },
      { input: "dvdf", expectedOutput: "3", isHidden: true },
      { input: "a", expectedOutput: "1", isHidden: true },
      { input: "abcdefg", expectedOutput: "7", isHidden: true },
      { input: "abba", expectedOutput: "2", isHidden: true },
      { input: "tmmzuxt", expectedOutput: "5", isHidden: true },
      { input: "anviaj", expectedOutput: "5", isHidden: true },
      { input: "ohvhjdml", expectedOutput: "6", isHidden: true },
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
      { input: "1\n1\n0", expectedOutput: "0", isHidden: false },
      { input: "3\n2 5 10\n27", expectedOutput: "4", isHidden: true },
      { input: "4\n186 419 83 408\n6249", expectedOutput: "20", isHidden: true },
      { input: "2\n3 7\n1", expectedOutput: "-1", isHidden: true },
      { input: "3\n1 3 4\n6", expectedOutput: "2", isHidden: true },
      { input: "2\n5 10\n15", expectedOutput: "2", isHidden: true },
      { input: "3\n2 4 6\n7", expectedOutput: "-1", isHidden: true },
      { input: "4\n1 5 10 25\n63", expectedOutput: "6", isHidden: true },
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
      { input: "2\n5 7", expectedOutput: "7 5", isHidden: false },
      { input: "4\n2 0 4 0", expectedOutput: "0 0 0 0", isHidden: true },
      { input: "3\n-2 -3 -4", expectedOutput: "12 8 6", isHidden: true },
      { input: "5\n1 1 1 1 1", expectedOutput: "1 1 1 1 1", isHidden: true },
      { input: "4\n0 10 20 30", expectedOutput: "6000 0 0 0", isHidden: true },
      { input: "3\n10 0 0", expectedOutput: "0 0 0", isHidden: true },
      { input: "5\n2 3 4 5 6", expectedOutput: "360 240 180 144 120", isHidden: true },
      { input: "4\n-1 -1 -1 -1", expectedOutput: "-1 -1 -1 -1", isHidden: true },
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
      { input: "12\n0 1 0 2 1 0 1 3 2 1 2 1", expectedOutput: "6", isHidden: false },
      { input: "6\n4 2 0 3 2 5", expectedOutput: "9", isHidden: false },
      { input: "4\n1 2 3 4", expectedOutput: "0", isHidden: false },
      { input: "5\n5 0 0 0 5", expectedOutput: "15", isHidden: true },
      { input: "1\n8", expectedOutput: "0", isHidden: true },
      { input: "2\n4 9", expectedOutput: "0", isHidden: true },
      { input: "4\n4 3 2 1", expectedOutput: "0", isHidden: true },
      { input: "7\n3 0 2 0 4 0 2", expectedOutput: "9", isHidden: true },
      { input: "5\n0 0 0 0 0", expectedOutput: "0", isHidden: true },
      { input: "6\n5 2 1 2 1 5", expectedOutput: "14", isHidden: true },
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
      { input: "abc\nabc", expectedOutput: "0", isHidden: false },
      { input: "kitten\nsitting", expectedOutput: "3", isHidden: true },
      { input: "a\nb", expectedOutput: "1", isHidden: true },
      { input: "ab\nba", expectedOutput: "2", isHidden: true },
      { input: "algorithm\naltruistic", expectedOutput: "6", isHidden: true },
      { input: "zoologicoarchaeologist\nzoogeologist", expectedOutput: "10", isHidden: true },
      { input: "saturday\nsunday", expectedOutput: "3", isHidden: true },
      { input: "abcde\nab", expectedOutput: "3", isHidden: true },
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
      { input: "()(())", expectedOutput: "6", isHidden: false },
      { input: "(((", expectedOutput: "0", isHidden: true },
      { input: "((()))", expectedOutput: "6", isHidden: true },
      { input: "()(()", expectedOutput: "2", isHidden: true },
      { input: "()))((()", expectedOutput: "2", isHidden: true },
      { input: "()", expectedOutput: "2", isHidden: true },
      { input: ")(", expectedOutput: "0", isHidden: true },
      { input: "(()(((()", expectedOutput: "2", isHidden: true },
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
      { input: "1\n9", expectedOutput: "9", isHidden: false },
      { input: "5\n1 1 1 1 1", expectedOutput: "5", isHidden: true },
      { input: "4\n0 0 0 0", expectedOutput: "0", isHidden: true },
      { input: "5\n1 2 3 4 5", expectedOutput: "9", isHidden: true },
      { input: "5\n5 4 3 2 1", expectedOutput: "9", isHidden: true },
      { input: "6\n6 2 5 4 5 1", expectedOutput: "12", isHidden: true },
      { input: "3\n2 1 2", expectedOutput: "3", isHidden: true },
      { input: "4\n4 2 0 3", expectedOutput: "4", isHidden: true },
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
  // ================= ROLE & TECH-STACK SPECIFIC CHALLENGES =================
  {
    id: "react-state-cart-reconciler",
    title: "Frontend State Action Cart Reconciler",
    difficulty: "Medium",
    topic: "Frontend State Management & Reducer Logic",
    roles: ["Frontend Developer", "Full Stack Developer"],
    skills: [
      "React",
      "Redux",
      "Next.js",
      "JavaScript",
      "TypeScript",
      "HTML",
      "CSS",
    ],
    question:
      "Simulate a Redux/React shopping cart state reducer processing n dispatched actions: ADD <id> <price> <qty>, INC <id> <delta>, or REMOVE <id>. If an item's quantity becomes <= 0, remove it from state. After applying all actions in order, print two space-separated integers: the number of distinct active items and the total cart price.",
    constraints: [
      "1 <= n <= 10^4",
      "If ADD targets an existing id, overwrite its price and add qty",
    ],
    examples: [
      {
        input: "3\nADD 1 50 2\nADD 2 30 1\nINC 1 1",
        output: "2 180",
        explanation: "Item 1 has qty 3 (150) and Item 2 has qty 1 (30).",
      },
      {
        input: "4\nADD 10 25 2\nADD 20 10 5\nREMOVE 10\nINC 20 -2",
        output: "1 30",
        explanation: "Item 10 is removed; Item 20 remains with qty 3 (30).",
      },
    ],
    testCases: [
      { input: "3\nADD 1 50 2\nADD 2 30 1\nINC 1 1", expectedOutput: "2 180", isHidden: false },
      { input: "4\nADD 10 25 2\nADD 20 10 5\nREMOVE 10\nINC 20 -2", expectedOutput: "1 30", isHidden: false },
      { input: "3\nADD 5 100 1\nINC 5 -1\nADD 6 40 2", expectedOutput: "1 80", isHidden: false },
      { input: "2\nADD 1 15 2\nREMOVE 1", expectedOutput: "0 0", isHidden: true },
      { input: "4\nADD 1 10 3\nADD 1 12 2\nINC 1 -1\nADD 2 50 1", expectedOutput: "2 98", isHidden: true },
      { input: "3\nREMOVE 99\nINC 99 5\nADD 3 15 4", expectedOutput: "1 60", isHidden: true },
      { input: "5\nADD 1 20 1\nADD 2 30 2\nADD 3 40 3\nINC 2 -5\nREMOVE 1", expectedOutput: "1 120", isHidden: true },
      { input: "2\nADD 7 99 0\nADD 8 10 2", expectedOutput: "1 20", isHidden: true },
      { input: "4\nADD 1 100 2\nINC 1 3\nADD 2 50 4\nINC 2 -4", expectedOutput: "1 500", isHidden: true },
      { input: "3\nADD 11 15 2\nADD 11 20 3\nREMOVE 11", expectedOutput: "0 0", isHidden: true },
    ],
    starterCode: {
      javascript: `const fs = require("fs");
const lines = fs.readFileSync(0, "utf8").trim().split(/\\r?\\n/);
const n = Number(lines[0] || 0);
const actions = lines.slice(1, 1 + n).map((line) => line.trim().split(/\\s+/));

function reconcileCart(actions) {
  // Implement immutable reducer state updates
  return "0 0";
}

console.log(reconcileCart(actions));`,
      python: `import sys

lines = sys.stdin.read().strip().splitlines()
n = int(lines[0]) if lines else 0
actions = [line.split() for line in lines[1:1 + n]]

def reconcile_cart(actions):
    # Implement state reducer updates
    return "0 0"

print(reconcile_cart(actions))`,
      java: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        if (!sc.hasNextInt()) return;
        int n = sc.nextInt();
        Map<Integer, int[]> cart = new HashMap<>();
        for (int i = 0; i < n; i++) {
            String op = sc.next();
            int id = sc.nextInt();
            if ("ADD".equals(op)) {
                int price = sc.nextInt();
                int qty = sc.nextInt();
                int prevQty = cart.containsKey(id) ? cart.get(id)[1] : 0;
                if (prevQty + qty > 0) cart.put(id, new int[]{price, prevQty + qty});
                else cart.remove(id);
            } else if ("INC".equals(op)) {
                int delta = sc.nextInt();
                if (cart.containsKey(id)) {
                    int[] item = cart.get(id);
                    item[1] += delta;
                    if (item[1] <= 0) cart.remove(id);
                }
            } else if ("REMOVE".equals(op)) {
                cart.remove(id);
            }
        }
        long total = 0;
        for (int[] item : cart.values()) total += (long) item[0] * item[1];
        System.out.println(cart.size() + " " + total);
    }
}`,
      cpp: `#include <iostream>
#include <string>
#include <unordered_map>
#include <utility>
using namespace std;

int main() {
    int n;
    if (!(cin >> n)) return 0;
    unordered_map<int, pair<long long, long long>> cart;
    for (int i = 0; i < n; ++i) {
        string op;
        int id;
        cin >> op >> id;
        if (op == "ADD") {
            long long price, qty;
            cin >> price >> qty;
            long long nextQty = (cart.count(id) ? cart[id].second : 0) + qty;
            if (nextQty > 0) cart[id] = {price, nextQty};
            else cart.erase(id);
        } else if (op == "INC") {
            long long delta;
            cin >> delta;
            if (cart.count(id)) {
                cart[id].second += delta;
                if (cart[id].second <= 0) cart.erase(id);
            }
        } else if (op == "REMOVE") {
            cart.erase(id);
        }
    }
    long long total = 0;
    for (const auto& kv : cart) total += kv.second.first * kv.second.second;
    cout << cart.size() << " " << total << endl;
    return 0;
}`,
    },
  },
  {
    id: "css-specificity-selector-ranker",
    title: "CSS Selector Specificity Resolver",
    difficulty: "Easy",
    topic: "HTML & CSS Engine Specificity",
    roles: ["Frontend Developer", "Full Stack Developer"],
    skills: ["HTML", "CSS", "Tailwind CSS", "Bootstrap", "JavaScript", "React"],
    question:
      "Given two CSS selector lines (line 1 = Selector 1, line 2 = Selector 2), compute each selector's (ID count, Class count, Element tag count) specificity tuple. Each token may contain an optional element tag name, #ids, and .classes. Print 1 if Selector 1 has strictly higher specificity, or 2 if Selector 2 wins (including ties, where the later rule takes precedence).",
    constraints: [
      "Tokens contain alphanumeric names with '#' for IDs and '.' for classes",
      "Line 1 = selector 1, Line 2 = selector 2",
    ],
    examples: [
      {
        input: "#header .btn\ndiv ul li a",
        output: "1",
        explanation: "(1, 1, 0) beats (0, 0, 4).",
      },
      {
        input: ".card .title\n.card h2.title",
        output: "2",
        explanation: "(0, 2, 1) beats (0, 2, 0).",
      },
    ],
    testCases: [
      { input: "#header .btn\ndiv ul li a", expectedOutput: "1", isHidden: false },
      { input: ".card .title\n.card h2.title", expectedOutput: "2", isHidden: false },
      { input: "button.primary\nform .submit", expectedOutput: "2", isHidden: false },
      { input: "#app #sidebar\n#app .menu .item span", expectedOutput: "1", isHidden: true },
      { input: "div p span\nh1", expectedOutput: "1", isHidden: true },
      { input: "#root\n.a.b.c.d.e", expectedOutput: "1", isHidden: true },
      { input: "ul.list li.item a\n#nav a", expectedOutput: "2", isHidden: true },
      { input: ".btn.active\n.btn .icon", expectedOutput: "2", isHidden: true },
      { input: "div#main.wrap\n#main div.wrap", expectedOutput: "2", isHidden: true },
      { input: "section article p\ndiv.card span", expectedOutput: "2", isHidden: true },
    ],
    starterCode: {
      javascript: `const fs = require("fs");
const lines = fs.readFileSync(0, "utf8").trim().split(/\\r?\\n/);

function compareSpecificity(sel1, sel2) {
  // Parse (#id, .class, tag) counts and return 1 or 2
  return 1;
}

console.log(compareSpecificity(lines[0] || "", lines[1] || ""));`,
      python: `import sys

lines = sys.stdin.read().strip().splitlines()

def compare_specificity(sel1, sel2):
    # Parse (#id, .class, tag) tuples and return 1 or 2
    return 1

print(compare_specificity(lines[0] if lines else "", lines[1] if len(lines) > 1 else ""))`,
      java: `import java.util.*;

public class Main {
    static int[] score(String sel) {
        int ids = 0, cls = 0, tags = 0;
        for (String tok : sel.trim().split("\\\\s+")) {
            if (tok.isEmpty()) continue;
            if (!tok.startsWith("#") && !tok.startsWith(".")) tags++;
            for (int i = 0; i < tok.length(); i++) {
                if (tok.charAt(i) == '#') ids++;
                else if (tok.charAt(i) == '.') cls++;
            }
        }
        return new int[]{ids, cls, tags};
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        String s1 = sc.hasNextLine() ? sc.nextLine() : "";
        String s2 = sc.hasNextLine() ? sc.nextLine() : "";
        int[] a = score(s1), b = score(s2);
        for (int i = 0; i < 3; i++) {
            if (a[i] != b[i]) {
                System.out.println(a[i] > b[i] ? 1 : 2);
                return;
            }
        }
        System.out.println(2);
    }
}`,
      cpp: `#include <iostream>
#include <sstream>
#include <string>
#include <array>
using namespace std;

array<int, 3> score(const string& sel) {
    istringstream iss(sel);
    string tok;
    int ids = 0, cls = 0, tags = 0;
    while (iss >> tok) {
        if (!tok.empty() && tok[0] != '#' && tok[0] != '.') tags++;
        for (char c : tok) {
            if (c == '#') ids++;
            else if (c == '.') cls++;
        }
    }
    return {ids, cls, tags};
}

int main() {
    string s1, s2;
    getline(cin, s1);
    getline(cin, s2);
    auto a = score(s1), b = score(s2);
    cout << (a > b ? 1 : 2) << endl;
    return 0;
}`,
    },
  },
  {
    id: "api-rate-limiter-window",
    title: "Sliding Window API Rate Limiter",
    difficulty: "Medium",
    topic: "Backend APIs & Rate Limiting",
    roles: [
      "Backend Developer",
      "Full Stack Developer",
      "Java Developer",
      "Python Developer",
    ],
    skills: [
      "Node.js",
      "Express",
      "REST API",
      "Redis",
      "Spring Boot",
      "FastAPI",
      "Django",
      "Flask",
    ],
    question:
      "Design a backend API rate limiter allowing at most k accepted requests within any sliding window of length W seconds. Two requests at timestamps prevT and currT belong to the same window if currT - prevT < W. Given n non-decreasing request timestamps, evaluate each request in order and print space-separated ALLOW or BLOCK decisions (blocked requests do not count toward the quota).",
    constraints: [
      "1 <= n <= 10^4",
      "Line 1 = n k W, Line 2 = n non-decreasing integer timestamps",
    ],
    examples: [
      {
        input: "4 2 10\n1 2 5 11",
        output: "ALLOW ALLOW BLOCK ALLOW",
        explanation: "At t=5, [1,2] already filled k=2; at t=11, t=1 expires (11-1=10 >= 10).",
      },
      {
        input: "4 1 5\n1 3 6 10",
        output: "ALLOW BLOCK ALLOW BLOCK",
        explanation: "Only 1 request allowed per 5-second sliding window.",
      },
    ],
    testCases: [
      { input: "4 2 10\n1 2 5 11", expectedOutput: "ALLOW ALLOW BLOCK ALLOW", isHidden: false },
      { input: "4 1 5\n1 3 6 10", expectedOutput: "ALLOW BLOCK ALLOW BLOCK", isHidden: false },
      { input: "5 3 4\n2 2 2 2 6", expectedOutput: "ALLOW ALLOW ALLOW BLOCK ALLOW", isHidden: false },
      { input: "4 2 1\n5 5 5 6", expectedOutput: "ALLOW ALLOW BLOCK ALLOW", isHidden: true },
      { input: "1 1 10\n42", expectedOutput: "ALLOW", isHidden: true },
      { input: "5 2 3\n1 2 3 4 5", expectedOutput: "ALLOW ALLOW BLOCK ALLOW ALLOW", isHidden: true },
      { input: "6 3 5\n0 1 2 3 5 6", expectedOutput: "ALLOW ALLOW ALLOW BLOCK ALLOW ALLOW", isHidden: true },
      { input: "4 4 10\n1 2 3 4", expectedOutput: "ALLOW ALLOW ALLOW ALLOW", isHidden: true },
      { input: "5 1 1\n10 10 11 11 12", expectedOutput: "ALLOW BLOCK ALLOW BLOCK ALLOW", isHidden: true },
      { input: "6 2 6\n1 4 5 7 10 12", expectedOutput: "ALLOW ALLOW BLOCK ALLOW ALLOW BLOCK", isHidden: true },
    ],
    starterCode: {
      javascript: `const fs = require("fs");
const tokens = fs.readFileSync(0, "utf8").trim().split(/\\s+/).map(Number);
const [n, k, w] = tokens;
const timestamps = tokens.slice(3, 3 + n);

function rateLimitDecisions(timestamps, k, w) {
  // Implement sliding window queue rate limiter
  return [];
}

console.log(rateLimitDecisions(timestamps, k, w).join(" "));`,
      python: `import sys
from collections import deque

data = list(map(int, sys.stdin.read().strip().split()))
n, k, w = data[0], data[1], data[2]
timestamps = data[3:3 + n]

def rate_limit_decisions(timestamps, k, w):
    # Implement sliding window deque rate limiter
    return []

print(" ".join(rate_limit_decisions(timestamps, k, w)))`,
      java: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        if (!sc.hasNextInt()) return;
        int n = sc.nextInt(), k = sc.nextInt(), w = sc.nextInt();
        Deque<Integer> q = new ArrayDeque<>();
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < n; i++) {
            int t = sc.nextInt();
            while (!q.isEmpty() && t - q.peekFirst() >= w) q.pollFirst();
            if (i > 0) out.append(' ');
            if (q.size() < k) {
                q.addLast(t);
                out.append("ALLOW");
            } else {
                out.append("BLOCK");
            }
        }
        System.out.println(out.toString());
    }
}`,
      cpp: `#include <iostream>
#include <deque>
using namespace std;

int main() {
    int n, k, w;
    if (!(cin >> n >> k >> w)) return 0;
    deque<int> q;
    for (int i = 0; i < n; ++i) {
        int t;
        cin >> t;
        while (!q.empty() && t - q.front() >= w) q.pop_front();
        if (i > 0) cout << ' ';
        if ((int)q.size() < k) {
            q.push_back(t);
            cout << "ALLOW";
        } else {
            cout << "BLOCK";
        }
    }
    cout << endl;
    return 0;
}`,
    },
  },
  {
    id: "sql-group-revenue-aggregator",
    title: "Database Group-By Revenue Aggregator",
    difficulty: "Easy",
    topic: "SQL & MongoDB Aggregation Pipelines",
    roles: [
      "Backend Developer",
      "Full Stack Developer",
      "Data Scientist",
      "Python Developer",
    ],
    skills: [
      "SQL",
      "PostgreSQL",
      "MySQL",
      "MongoDB",
      "Node.js",
      "Express",
      "Pandas",
    ],
    question:
      "Replicate a SQL GROUP BY / MongoDB $group aggregation query on n transaction rows (<category> <amount>). Aggregate total revenue per category and print '<topCategory> <totalRevenue>' for the category with the highest total revenue (break ties by lexicographically smallest category name).",
    constraints: [
      "1 <= n <= 10^4",
      "Line 1 = n, next n lines contain category string and integer amount",
    ],
    examples: [
      {
        input: "4\nbooks 120\ntech 500\nbooks 450\ntech 100",
        output: "tech 600",
        explanation: "tech sums to 600 while books sums to 570.",
      },
      {
        input: "3\ncloud 200\napi 200\ndb 150",
        output: "api 200",
        explanation: "api and cloud tie at 200; 'api' wins alphabetically.",
      },
    ],
    testCases: [
      { input: "4\nbooks 120\ntech 500\nbooks 450\ntech 100", expectedOutput: "tech 600", isHidden: false },
      { input: "3\ncloud 200\napi 200\ndb 150", expectedOutput: "api 200", isHidden: false },
      { input: "3\nsaas 900\nsaas 100\nai 950", expectedOutput: "saas 1000", isHidden: false },
      { input: "1\nmobile 75", expectedOutput: "mobile 75", isHidden: true },
      { input: "4\nbeta 300\nalpha 300\ngamma 300\nbeta 0", expectedOutput: "alpha 300", isHidden: true },
      { input: "5\nui 10\nux 20\nui 20\ndb 30\napi 29", expectedOutput: "db 30", isHidden: true },
      { input: "3\nx 1000\ny 500\ny 600", expectedOutput: "y 1100", isHidden: true },
      { input: "4\nml 150\nai 150\nml 50\nai 50", expectedOutput: "ai 200", isHidden: true },
      { input: "2\nfin 999\nhr 1000", expectedOutput: "hr 1000", isHidden: true },
      { input: "5\na 1\nb 2\nc 3\na 2\nb 1", expectedOutput: "a 3", isHidden: true },
    ],
    starterCode: {
      javascript: `const fs = require("fs");
const lines = fs.readFileSync(0, "utf8").trim().split(/\\r?\\n/);
const n = Number(lines[0] || 0);
const rows = lines.slice(1, 1 + n).map((line) => {
  const [cat, amt] = line.trim().split(/\\s+/);
  return { cat, amt: Number(amt) };
});

function topRevenueCategory(rows) {
  // Aggregate revenue per category
  return "";
}

console.log(topRevenueCategory(rows));`,
      python: `import sys

lines = sys.stdin.read().strip().splitlines()
n = int(lines[0]) if lines else 0
rows = []
for line in lines[1:1 + n]:
    cat, amt = line.split()
    rows.append((cat, int(amt)))

def top_revenue_category(rows):
    # Aggregate revenue per category
    return ""

print(top_revenue_category(rows))`,
      java: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        if (!sc.hasNextInt()) return;
        int n = sc.nextInt();
        Map<String, Long> totals = new HashMap<>();
        for (int i = 0; i < n; i++) {
            String cat = sc.next();
            long amt = sc.nextLong();
            totals.put(cat, totals.getOrDefault(cat, 0L) + amt);
        }
        String bestCat = "";
        long bestAmt = Long.MIN_VALUE;
        for (Map.Entry<String, Long> e : totals.entrySet()) {
            if (e.getValue() > bestAmt || (e.getValue() == bestAmt && e.getKey().compareTo(bestCat) < 0)) {
                bestCat = e.getKey();
                bestAmt = e.getValue();
            }
        }
        System.out.println(bestCat + " " + bestAmt);
    }
}`,
      cpp: `#include <iostream>
#include <map>
#include <string>
using namespace std;

int main() {
    int n;
    if (!(cin >> n)) return 0;
    map<string, long long> totals;
    for (int i = 0; i < n; ++i) {
        string cat;
        long long amt;
        cin >> cat >> amt;
        totals[cat] += amt;
    }
    string bestCat;
    long long bestAmt = -1;
    for (const auto& kv : totals) {
        if (bestCat.empty() || kv.second > bestAmt) {
            bestCat = kv.first;
            bestAmt = kv.second;
        }
    }
    cout << bestCat << " " << bestAmt << endl;
    return 0;
}`,
    },
  },
  {
    id: "java-oop-task-scheduler",
    title: "OOP Priority Task Dispatch Queue",
    difficulty: "Medium",
    topic: "OOP Comparators & Priority Queue Scheduling",
    roles: ["Java Developer", "Backend Developer"],
    skills: [
      "Java",
      "OOP",
      "Spring Boot",
      "Spring",
      "Data Structures",
      "Algorithms",
    ],
    question:
      "Given n job objects (<taskId> <priority>), schedule them using a custom priority comparator: dispatch higher priority first, breaking ties by smaller numeric taskId first. Print the dispatched taskIds separated by spaces.",
    constraints: [
      "1 <= n <= 10^4",
      "Line 1 = n, next n lines contain taskId and priority integers",
    ],
    examples: [
      {
        input: "3\n101 2\n102 5\n103 5",
        output: "102 103 101",
        explanation: "Priority 5 tasks precede priority 2; 102 < 103.",
      },
      {
        input: "4\n40 1\n10 3\n30 2\n20 3",
        output: "10 20 30 40",
        explanation: "Sorted by priority descending then taskId ascending.",
      },
    ],
    testCases: [
      { input: "3\n101 2\n102 5\n103 5", expectedOutput: "102 103 101", isHidden: false },
      { input: "4\n40 1\n10 3\n30 2\n20 3", expectedOutput: "10 20 30 40", isHidden: false },
      { input: "3\n5 10\n2 10\n9 10", expectedOutput: "2 5 9", isHidden: false },
      { input: "2\n7 1\n3 9", expectedOutput: "3 7", isHidden: true },
      { input: "1\n42 1", expectedOutput: "42", isHidden: true },
      { input: "5\n50 4\n40 4\n30 4\n20 4\n10 4", expectedOutput: "10 20 30 40 50", isHidden: true },
      { input: "4\n1 100\n2 50\n3 100\n4 75", expectedOutput: "1 3 4 2", isHidden: true },
      { input: "5\n10 -1\n20 0\n30 -1\n40 5\n50 0", expectedOutput: "40 20 50 10 30", isHidden: true },
      { input: "3\n999 8\n111 8\n555 8", expectedOutput: "111 555 999", isHidden: true },
      { input: "4\n8 2\n4 4\n6 3\n2 5", expectedOutput: "2 4 6 8", isHidden: true },
    ],
    starterCode: {
      javascript: `const fs = require("fs");
const tokens = fs.readFileSync(0, "utf8").trim().split(/\\s+/).map(Number);
const n = tokens[0] || 0;
const tasks = [];
for (let i = 0; i < n; i++) {
  tasks.push({ id: tokens[1 + i * 2], priority: tokens[2 + i * 2] });
}

function scheduleTasks(tasks) {
  // Sort using custom comparator
  return [];
}

console.log(scheduleTasks(tasks).join(" "));`,
      python: `import sys

data = list(map(int, sys.stdin.read().strip().split()))
n = data[0] if data else 0
tasks = [(data[1 + 2 * i], data[2 + 2 * i]) for i in range(n)]

def schedule_tasks(tasks):
    # Sort by (-priority, task_id)
    return []

print(" ".join(map(str, schedule_tasks(tasks))))`,
      java: `import java.util.*;

public class Main {
    static class Task {
        int id, priority;
        Task(int id, int priority) {
            this.id = id;
            this.priority = priority;
        }
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        if (!sc.hasNextInt()) return;
        int n = sc.nextInt();
        List<Task> tasks = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            tasks.add(new Task(sc.nextInt(), sc.nextInt()));
        }
        tasks.sort((a, b) -> a.priority != b.priority
            ? Integer.compare(b.priority, a.priority)
            : Integer.compare(a.id, b.id));
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < tasks.size(); i++) {
            if (i > 0) sb.append(' ');
            sb.append(tasks.get(i).id);
        }
        System.out.println(sb.toString());
    }
}`,
      cpp: `#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

int main() {
    int n;
    if (!(cin >> n)) return 0;
    vector<pair<int, int>> tasks(n);
    for (int i = 0; i < n; ++i) cin >> tasks[i].first >> tasks[i].second;
    sort(tasks.begin(), tasks.end(), [](const auto& a, const auto& b) {
        if (a.second != b.second) return a.second > b.second;
        return a.first < b.first;
    });
    for (int i = 0; i < n; ++i) {
        if (i > 0) cout << ' ';
        cout << tasks[i].first;
    }
    cout << endl;
    return 0;
}`,
    },
  },
  {
    id: "ml-feature-standardization",
    title: "ML Z-Score Feature Standardizer",
    difficulty: "Easy",
    topic: "ML Preprocessing & Feature Scaling",
    roles: ["Machine Learning Engineer", "Data Scientist", "Python Developer"],
    skills: [
      "Python",
      "NumPy",
      "Pandas",
      "Scikit-learn",
      "PyTorch",
      "TensorFlow",
      "Machine Learning",
    ],
    question:
      "Implement standard z-score feature normalization z_i = (x_i - mean) / std over n numeric feature values using population standard deviation (divide variance by n). If std is 0, output 0.00 for every value. Print all normalized values space-separated rounded to 2 decimal places.",
    constraints: [
      "1 <= n <= 10^4",
      "Line 1 = n, Line 2 = n space-separated numbers",
    ],
    examples: [
      {
        input: "3\n10 20 30",
        output: "-1.22 0.00 1.22",
        explanation: "Mean is 20, population std is ~8.165.",
      },
      {
        input: "4\n2 2 4 4",
        output: "-1.00 -1.00 1.00 1.00",
        explanation: "Mean is 3 and population std is 1.",
      },
    ],
    testCases: [
      { input: "3\n10 20 30", expectedOutput: "-1.22 0.00 1.22", isHidden: false },
      { input: "4\n2 2 4 4", expectedOutput: "-1.00 -1.00 1.00 1.00", isHidden: false },
      { input: "3\n5 5 5", expectedOutput: "0.00 0.00 0.00", isHidden: false },
      { input: "2\n0 4", expectedOutput: "-1.00 1.00", isHidden: true },
      { input: "1\n100", expectedOutput: "0.00", isHidden: true },
      { input: "5\n1 2 3 4 5", expectedOutput: "-1.41 -0.71 0.00 0.71 1.41", isHidden: true },
      { input: "4\n-10 0 10 20", expectedOutput: "-1.34 -0.45 0.45 1.34", isHidden: true },
      { input: "3\n-5 -5 5", expectedOutput: "-0.71 -0.71 1.41", isHidden: true },
      { input: "4\n100 200 300 400", expectedOutput: "-1.34 -0.45 0.45 1.34", isHidden: true },
      { input: "2\n10 10", expectedOutput: "0.00 0.00", isHidden: true },
    ],
    starterCode: {
      javascript: `const fs = require("fs");
const tokens = fs.readFileSync(0, "utf8").trim().split(/\\s+/).map(Number);
const n = tokens[0] || 0;
const values = tokens.slice(1, 1 + n);

function standardize(values) {
  // Compute mean and population std
  return values.map(() => "0.00");
}

console.log(standardize(values).join(" "));`,
      python: `import sys
import math

data = list(map(float, sys.stdin.read().strip().split()))
n = int(data[0]) if data else 0
values = data[1:1 + n]

def standardize(values):
    # Compute mean and population std
    return ["0.00" for _ in values]

print(" ".join(standardize(values)))`,
      java: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        if (!sc.hasNextInt()) return;
        int n = sc.nextInt();
        double[] arr = new double[n];
        double sum = 0;
        for (int i = 0; i < n; i++) {
            arr[i] = sc.nextDouble();
            sum += arr[i];
        }
        double mean = sum / n;
        double var = 0;
        for (double x : arr) var += (x - mean) * (x - mean);
        double std = Math.sqrt(var / n);
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < n; i++) {
            if (i > 0) sb.append(' ');
            double z = std == 0 ? 0.0 : (arr[i] - mean) / std;
            if (Math.abs(z) < 0.005) z = 0.0;
            sb.append(String.format(Locale.US, "%.2f", z));
        }
        System.out.println(sb.toString());
    }
}`,
      cpp: `#include <iostream>
#include <vector>
#include <cmath>
#include <iomanip>
using namespace std;

int main() {
    int n;
    if (!(cin >> n)) return 0;
    vector<double> arr(n);
    double sum = 0;
    for (int i = 0; i < n; ++i) {
        cin >> arr[i];
        sum += arr[i];
    }
    double mean = sum / n, var = 0;
    for (double x : arr) var += (x - mean) * (x - mean);
    double stdv = sqrt(var / n);
    cout << fixed << setprecision(2);
    for (int i = 0; i < n; ++i) {
        if (i > 0) cout << ' ';
        double z = stdv == 0 ? 0.0 : (arr[i] - mean) / stdv;
        if (fabs(z) < 0.005) z = 0.0;
        cout << z;
    }
    cout << endl;
    return 0;
}`,
    },
  },
  {
    id: "ml-confusion-matrix-f1",
    title: "Classification F1-Score Metric Pipeline",
    difficulty: "Hard",
    topic: "ML Evaluation Metrics & Confusion Matrix",
    roles: ["Data Scientist", "Machine Learning Engineer", "Python Developer"],
    skills: [
      "Machine Learning",
      "Deep Learning",
      "Scikit-learn",
      "PyTorch",
      "TensorFlow",
      "Pandas",
      "Python",
    ],
    question:
      "Given ground-truth binary labels y_true and model predictions y_pred (0 or 1), compute the confusion matrix counts TP, FP, and FN, and print the binary F1-score = TP / (TP + 0.5 * (FP + FN)) rounded to 2 decimal places (print 0.00 when TP == 0).",
    constraints: [
      "1 <= n <= 10^4",
      "Line 1 = n, Line 2 = n labels for y_true, Line 3 = n labels for y_pred",
    ],
    examples: [
      {
        input: "4\n1 0 1 1\n1 1 1 0",
        output: "0.67",
        explanation: "TP=2, FP=1, FN=1 => F1 = 2 / 3 = 0.67.",
      },
      {
        input: "4\n1 1 0 0\n1 1 0 0",
        output: "1.00",
        explanation: "All positive predictions match ground truth.",
      },
    ],
    testCases: [
      { input: "4\n1 0 1 1\n1 1 1 0", expectedOutput: "0.67", isHidden: false },
      { input: "4\n1 1 0 0\n1 1 0 0", expectedOutput: "1.00", isHidden: false },
      { input: "3\n0 0 0\n1 1 0", expectedOutput: "0.00", isHidden: false },
      { input: "5\n1 1 1 0 0\n1 1 0 0 0", expectedOutput: "0.80", isHidden: true },
      { input: "1\n1\n1", expectedOutput: "1.00", isHidden: true },
      { input: "1\n1\n0", expectedOutput: "0.00", isHidden: true },
      { input: "6\n1 1 1 0 0 0\n1 0 1 1 0 1", expectedOutput: "0.57", isHidden: true },
      { input: "4\n0 1 0 1\n1 0 1 0", expectedOutput: "0.00", isHidden: true },
      { input: "5\n1 1 1 1 1\n1 1 1 1 0", expectedOutput: "0.89", isHidden: true },
      { input: "4\n1 0 1 0\n1 0 0 0", expectedOutput: "0.67", isHidden: true },
    ],
    starterCode: {
      javascript: `const fs = require("fs");
const tokens = fs.readFileSync(0, "utf8").trim().split(/\\s+/).map(Number);
const n = tokens[0] || 0;
const yTrue = tokens.slice(1, 1 + n);
const yPred = tokens.slice(1 + n, 1 + 2 * n);

function computeF1(yTrue, yPred) {
  // Compute TP, FP, FN and F1 score
  return "0.00";
}

console.log(computeF1(yTrue, yPred));`,
      python: `import sys

data = list(map(int, sys.stdin.read().strip().split()))
n = data[0] if data else 0
y_true = data[1:1 + n]
y_pred = data[1 + n:1 + 2 * n]

def compute_f1(y_true, y_pred):
    # Compute TP, FP, FN and F1 score
    return "0.00"

print(compute_f1(y_true, y_pred))`,
      java: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        if (!sc.hasNextInt()) return;
        int n = sc.nextInt();
        int[] yt = new int[n];
        for (int i = 0; i < n; i++) yt[i] = sc.nextInt();
        int tp = 0, fp = 0, fn = 0;
        for (int i = 0; i < n; i++) {
            int yp = sc.nextInt();
            if (yt[i] == 1 && yp == 1) tp++;
            else if (yt[i] == 0 && yp == 1) fp++;
            else if (yt[i] == 1 && yp == 0) fn++;
        }
        double f1 = tp == 0 ? 0.0 : (double) tp / (tp + 0.5 * (fp + fn));
        System.out.printf(Locale.US, "%.2f%n", f1);
    }
}`,
      cpp: `#include <iostream>
#include <vector>
#include <iomanip>
using namespace std;

int main() {
    int n;
    if (!(cin >> n)) return 0;
    vector<int> yt(n);
    for (int i = 0; i < n; ++i) cin >> yt[i];
    int tp = 0, fp = 0, fn = 0;
    for (int i = 0; i < n; ++i) {
        int yp;
        cin >> yp;
        if (yt[i] == 1 && yp == 1) tp++;
        else if (yt[i] == 0 && yp == 1) fp++;
        else if (yt[i] == 1 && yp == 0) fn++;
    }
    double f1 = tp == 0 ? 0.0 : (double)tp / (tp + 0.5 * (fp + fn));
    cout << fixed << setprecision(2) << f1 << endl;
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

const TECH_SIGNAL_VOCAB = [
  "JavaScript",
  "TypeScript",
  "Python",
  "Java",
  "C++",
  "C#",
  "Go",
  "Rust",
  "React",
  "Next.js",
  "Redux",
  "Angular",
  "Vue",
  "Node.js",
  "Express",
  "FastAPI",
  "Django",
  "Flask",
  "Spring Boot",
  "Spring",
  "MongoDB",
  "PostgreSQL",
  "MySQL",
  "Redis",
  "SQL",
  "GraphQL",
  "REST API",
  "HTML",
  "CSS",
  "Tailwind CSS",
  "Bootstrap",
  "Machine Learning",
  "Deep Learning",
  "NumPy",
  "Pandas",
  "Scikit-learn",
  "TensorFlow",
  "PyTorch",
  "Data Structures",
  "Algorithms",
  "OOP",
  "Docker",
  "Kubernetes",
];

function escapeSkillRegex(value) {
  return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function textContainsSkill(text, skill) {
  const escaped = escapeSkillRegex(String(skill || "").toLowerCase());
  if (!escaped) return false;
  return new RegExp(`(^|[^a-z0-9_+#.])${escaped}($|[^a-z0-9_+#.])`, "i").test(
    String(text || "")
  );
}

/**
 * Combines explicit resume skills, projects, experience lines, and raw text
 * so Coding Interview personalization works reliably even on partial PDF parses.
 */
function extractResumeSignals({
  resumeText = "",
  resumeSkills = [],
  resumeProjects = [],
  resumeExperience = [],
} = {}) {
  const corpus = [
    String(resumeText || ""),
    ...(Array.isArray(resumeProjects) ? resumeProjects : []),
    ...(Array.isArray(resumeExperience) ? resumeExperience : []),
  ]
    .filter(Boolean)
    .join("\n");

  const skillMap = new Map();
  for (const s of Array.isArray(resumeSkills) ? resumeSkills : []) {
    const cleaned = String(s || "").trim();
    if (cleaned) skillMap.set(cleaned.toLowerCase(), cleaned);
  }
  for (const kw of TECH_SIGNAL_VOCAB) {
    if (textContainsSkill(corpus, kw) && !skillMap.has(kw.toLowerCase())) {
      skillMap.set(kw.toLowerCase(), kw);
    }
  }

  return {
    skills: Array.from(skillMap.values()),
    projects: (Array.isArray(resumeProjects) ? resumeProjects : [])
      .map((p) => String(p || "").trim())
      .filter(Boolean),
    experience: (Array.isArray(resumeExperience) ? resumeExperience : [])
      .map((e) => String(e || "").trim())
      .filter(Boolean),
    hasResume: Boolean(
      corpus.trim() || (Array.isArray(resumeSkills) && resumeSkills.length > 0)
    ),
  };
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
    matchedSkills: Array.isArray(question.matchedSkills)
      ? question.matchedSkills
      : [],
  };
}

function getCodingQuestionsForSetup({
  role = "Full Stack Developer",
  difficulty = "Medium",
  totalQuestions = 3,
  language = "javascript",
  resumeText = "",
  resumeSkills = [],
  resumeProjects = [],
  resumeExperience = [],
  excludedTitles = [],
} = {}) {
  const count = Math.min(
    Math.max(Number(totalQuestions) || 3, 1),
    CODING_QUESTIONS.length
  );
  const normDiff = String(difficulty || "Medium").trim().toLowerCase();
  const normLang = normalizeLanguage(language);
  const langLabel =
    normLang === "python"
      ? "python"
      : normLang === "java"
      ? "java"
      : normLang === "cpp"
      ? "c++"
      : "javascript";

  const excludedSet = new Set(
    (excludedTitles || []).map((t) => String(t || "").trim().toLowerCase())
  );

  const signals = extractResumeSignals({
    resumeText,
    resumeSkills,
    resumeProjects,
    resumeExperience,
  });

  const resumeSkillSet = new Set(signals.skills.map((s) => s.toLowerCase()));
  const projectAndExpText = [...signals.projects, ...signals.experience]
    .join(" ")
    .toLowerCase();
  const roleDefaultSkills = (ROLE_SKILL_PRIORITIES[role] || []).map((s) =>
    s.toLowerCase()
  );

  // Strict role filtering first so generic unrelated questions are excluded whenever possible
  const roleMatchedAll = CODING_QUESTIONS.filter((q) =>
    (q.roles || []).includes(role)
  );
  const nonExcludedRolePool = roleMatchedAll.filter(
    (q) => !excludedSet.has(q.title.toLowerCase())
  );

  let primaryPool =
    nonExcludedRolePool.length >= count
      ? nonExcludedRolePool
      : roleMatchedAll.length >= count
      ? roleMatchedAll
      : CODING_QUESTIONS.filter((q) => !excludedSet.has(q.title.toLowerCase()));

  if (primaryPool.length < count) {
    primaryPool = CODING_QUESTIONS;
  }

  const scoreCandidate = (q) => {
    let score = 0;
    const roleMatch = (q.roles || []).includes(role);
    if (roleMatch) score += 25;

    const matchedSkills = [];
    for (const s of q.skills || []) {
      const lower = s.toLowerCase();
      if (resumeSkillSet.has(lower)) {
        matchedSkills.push(s);
        score += 12;
      } else if (roleDefaultSkills.includes(lower)) {
        score += 4;
      }
      if (projectAndExpText && projectAndExpText.includes(lower)) {
        score += 6;
      }
      if (lower === langLabel) {
        score += 3;
      }
    }

    // Penalize pure generic algorithmic puzzles slightly if specialized role+stack challenges match
    const isGenericFallback =
      q.topic === "Arrays & Hashing" ||
      q.topic === "Two Pointers" ||
      q.topic === "Dynamic Programming";
    if (isGenericFallback && signals.hasResume && matchedSkills.length === 0) {
      score -= 8;
    }

    if (q.difficulty.toLowerCase() === normDiff) score += 8;
    score += Math.random() * 1.2;

    return { question: q, score, matchedSkills, roleMatch };
  };

  const scored = primaryPool.map(scoreCandidate);

  // When a resume exists, prioritize challenges matching BOTH role AND resume skills
  if (signals.hasResume) {
    const dualMatched = scored.filter(
      (item) => item.roleMatch && item.matchedSkills.length > 0
    );
    const poolToSort = dualMatched.length >= count ? dualMatched : scored;
    poolToSort.sort((a, b) => b.score - a.score);
    const chosen = poolToSort.slice(0, count);
    chosen.sort(
      (a, b) =>
        (DIFFICULTY_RANK[a.question.difficulty] || 2) -
        (DIFFICULTY_RANK[b.question.difficulty] || 2)
    );
    return chosen.map((item) =>
      sanitizeCodingQuestionForClient({
        ...item.question,
        resumeBased: signals.hasResume && item.matchedSkills.length > 0,
        matchedSkills: item.matchedSkills,
      })
    );
  }

  scored.sort((a, b) => b.score - a.score);
  const chosen = scored.slice(0, count);
  chosen.sort(
    (a, b) =>
      (DIFFICULTY_RANK[a.question.difficulty] || 2) -
      (DIFFICULTY_RANK[b.question.difficulty] || 2)
  );

  return chosen.map((item) =>
    sanitizeCodingQuestionForClient({
      ...item.question,
      resumeBased: false,
      matchedSkills: (item.question.skills || []).filter((s) =>
        roleDefaultSkills.includes(s.toLowerCase())
      ),
    })
  );
}

function splitSampleAndHiddenTestCases(challenge) {
  const allTestCases = Array.isArray(challenge?.testCases)
    ? challenge.testCases
    : [];
  const rawExamples = Array.isArray(challenge?.examples)
    ? challenge.examples
    : [];

  // Group 1: ONLY the sample examples provided in the coding question
  const sampleTestCases =
    rawExamples.length > 0
      ? rawExamples.map((ex) => ({
          input: String(ex?.input ?? ""),
          expectedOutput: String(ex?.output ?? ""),
          isHidden: false,
        }))
      : allTestCases
          .filter((tc) => !tc.isHidden)
          .slice(0, 3)
          .map((tc) => ({
            input: String(tc?.input ?? ""),
            expectedOutput: String(tc?.expectedOutput ?? ""),
            isHidden: false,
          }));

  // Group 2: Exactly 10 separate hidden test cases per question
  const hiddenPool = allTestCases.filter((tc) => tc.isHidden);
  const nonHiddenPool = allTestCases.filter((tc) => !tc.isHidden);
  const combinedHidden = [...hiddenPool, ...nonHiddenPool];

  const hiddenTestCases = [];
  for (let i = 0; i < 10; i += 1) {
    const src = combinedHidden[i] || combinedHidden[combinedHidden.length - 1];
    if (!src) break;
    hiddenTestCases.push({
      input: String(src.input ?? ""),
      expectedOutput: String(src.expectedOutput ?? ""),
      isHidden: true,
    });
  }

  return { sampleTestCases, hiddenTestCases };
}

module.exports = {
  CODING_LANGUAGES,
  CODING_QUESTIONS,
  ROLE_SKILL_PRIORITIES,
  DIFFICULTY_RANK,
  normalizeLanguage,
  formatStarterCode,
  extractResumeSignals,
  getCodingQuestionById,
  sanitizeCodingQuestionForClient,
  getCodingQuestionsForSetup,
  splitSampleAndHiddenTestCases,
};

