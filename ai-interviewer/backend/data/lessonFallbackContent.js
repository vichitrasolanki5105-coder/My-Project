/**
 * Verified CS reference lessons used ONLY when Gemini AI is temporarily unavailable (e.g. HTTP 503).
 * Every lesson is clearly marked generatedWithAI: false so learners can regenerate with Gemini anytime.
 */

const REFERENCE_LESSONS = {
  "data structures and algorithms": {
    introduction:
      "Data Structures organize data in memory so it can be accessed and modified efficiently, while Algorithms are step-by-step procedures to solve problems. Mastering both is the foundation of technical coding interviews.",
    sections: [
      {
        heading: "1. Time & Space Complexity (Big-O)",
        definition:
          "Big-O notation describes how an algorithm's runtime or memory usage grows as the input size n increases.",
        explanation:
          "Instead of measuring seconds (which vary by computer), engineers count operations in the worst case. Constant time O(1) stays fast regardless of size, O(log n) halves the problem each step, O(n) scans once, O(n log n) is typical of efficient sorting, and O(n^2) uses nested loops that slow down quickly on large inputs.",
        example:
          "Accessing arr[5] is O(1). Searching an unsorted array takes O(n). Binary search on a sorted array takes O(log n).",
        keyPoints: [
          "Drop constants and lower-order terms (e.g., O(2n + 5) simplifies to O(n)).",
          "Always analyze both time complexity and auxiliary space complexity.",
          "Trade space for speed using hash maps when needed.",
        ],
      },
      {
        heading: "2. Arrays & Hash Maps",
        definition:
          "Arrays store elements in contiguous memory indexed from 0; Hash Maps store key-value pairs for average O(1) lookup.",
        explanation:
          "Arrays excel at indexed reads and sequential scans (two-pointer and sliding-window patterns). Hash Maps convert O(n^2) nested-loop searches into O(n) single-pass solutions by remembering previously seen values or frequencies.",
        example:
          "Two Sum: iterate once, store each number's index in a Map, and check if (target - num) already exists.",
        keyPoints: [
          "Array insertion/deletion in the middle is O(n) because elements must shift.",
          "Use frequency maps for anagram, duplicate, and counting problems.",
          "Watch out for hash collisions in worst-case theoretical analysis.",
        ],
      },
      {
        heading: "3. Stacks, Queues, Trees & Graphs",
        definition:
          "Stacks follow LIFO (Last In, First Out), Queues follow FIFO (First In, First Out), Trees represent hierarchies, and Graphs model arbitrary connections.",
        explanation:
          "Use a stack for balanced parentheses, undo history, and DFS traversal. Use a queue for BFS shortest paths in unweighted graphs and level-order tree traversal. Binary Search Trees keep left < root < right so search averages O(log n).",
        example:
          "Checking whether '({[]})' is valid: push opening brackets onto a stack and pop to match closing brackets.",
        keyPoints: [
          "BFS uses a Queue and guarantees the shortest path in unweighted graphs.",
          "DFS uses a Stack or recursion and explores deep branches first.",
          "Always track visited nodes in graphs to avoid infinite cycles.",
        ],
      },
    ],
    formulasOrSyntax: [
      {
        label: "Binary Search Template",
        code: "let lo = 0, hi = arr.length - 1;\nwhile (lo <= hi) {\n  const mid = lo + Math.floor((hi - lo) / 2);\n  if (arr[mid] === target) return mid;\n  if (arr[mid] < target) lo = mid + 1;\n  else hi = mid - 1;\n}",
        note: "Runs in O(log n) time and O(1) space on a sorted array.",
      },
      {
        label: "Hash Map Frequency Pattern",
        code: "const freq = new Map();\nfor (const x of nums) {\n  freq.set(x, (freq.get(x) || 0) + 1);\n}",
        note: "Counts occurrences in O(n) time instead of O(n^2) nested loops.",
      },
    ],
    practicalApplications: [
      "Database indexing uses B-Trees for fast range queries.",
      "GPS navigation uses graph shortest-path algorithms (Dijkstra / A*).",
      "Browser back/forward navigation and call stacks use LIFO stacks.",
      "Caching layers (LRU Cache) combine a hash map with a doubly linked list.",
    ],
    keyTakeaways: [
      "Pick the right data structure before coding to unlock optimal complexity.",
      "State time and space complexity clearly during interviews.",
      "Use Two Pointers, Sliding Window, Hash Maps, and Binary Search as core patterns.",
      "Always test edge cases: empty input, single element, duplicates, and negative numbers.",
    ],
    mcqs: [
      {
        question: "What is the worst-case time complexity of Binary Search on a sorted array of size n?",
        options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
        correctIndex: 1,
        explanation: "Binary search cuts the remaining search interval in half on each comparison, yielding O(log n).",
      },
      {
        question: "Which data structure is best suited for Breadth-First Search (BFS)?",
        options: ["Stack", "Queue", "Binary Heap", "Trie"],
        correctIndex: 1,
        explanation: "BFS explores vertices level by level using a FIFO Queue.",
      },
      {
        question: "What is the average time complexity of lookup in a Hash Map?",
        options: ["O(1)", "O(log n)", "O(n)", "O(n^2)"],
        correctIndex: 0,
        explanation: "A good hash function maps keys directly to buckets for constant-time average lookup.",
      },
      {
        question: "Which principle does a Stack follow?",
        options: ["FIFO", "LIFO", "LILO", "Priority Order"],
        correctIndex: 1,
        explanation: "A Stack removes the most recently added item first (Last In, First Out).",
      },
      {
        question: "Why should you maintain a 'visited' set when traversing a graph?",
        options: [
          "To sort vertices alphabetically",
          "To prevent infinite loops on cycles",
          "To double traversal speed",
          "To convert the graph into a heap",
        ],
        correctIndex: 1,
        explanation: "Graphs may contain cycles; tracking visited nodes prevents revisiting them indefinitely.",
      },
    ],
    practiceExercise: {
      title: "First Unique Character in a String",
      prompt:
        "Given a string s, return the index of the first non-repeating character. If it does not exist, return -1. Aim for O(n) time complexity.",
      hint: "Use a frequency map on the first pass, then scan the string once more to find the first character with count 1.",
      sampleSolution:
        "function firstUniqChar(s) {\n  const count = new Map();\n  for (const ch of s) count.set(ch, (count.get(ch) || 0) + 1);\n  for (let i = 0; i < s.length; i++) {\n    if (count.get(s[i]) === 1) return i;\n  }\n  return -1;\n}",
    },
  },
  javascript: {
    introduction:
      "JavaScript is the programming language of the web, powering interactive frontends and Node.js backends. Understanding scope, closures, asynchronous execution, and the event loop is essential for developer interviews.",
    sections: [
      {
        heading: "1. Variables, Scope & Hoisting",
        definition:
          "Scope controls where variables are accessible; var is function-scoped while let and const are block-scoped.",
        explanation:
          "Hoisting moves declarations to the top of their scope before execution. let and const enter a Temporal Dead Zone (TDZ) until initialized, preventing accidental use before declaration.",
        example:
          "Inside an if-block, const x = 10 is only visible inside that block, whereas var y = 10 leaks out to the enclosing function.",
        keyPoints: [
          "Prefer const by default; use let when reassignment is required.",
          "Avoid var in modern JavaScript to prevent scope bugs.",
          "const prevents reassigning the binding, not mutating object properties.",
        ],
      },
      {
        heading: "2. Closures",
        definition:
          "A closure is a function that remembers and accesses variables from its outer lexical scope even after the outer function has returned.",
        explanation:
          "Closures enable private state, function factories, memoization, and callbacks. Each call to the outer function creates a separate lexical environment.",
        example:
          "function makeCounter() { let n = 0; return () => ++n; } — calling the returned function increments the private n.",
        keyPoints: [
          "Useful for encapsulation without classes.",
          "Common interview question: var vs let inside a for-loop with setTimeout.",
          "Be mindful of holding large objects in closures that stay alive.",
        ],
      },
      {
        heading: "3. Promises, async/await & the Event Loop",
        definition:
          "The Event Loop coordinates synchronous call stack execution with asynchronous callbacks in microtask and macrotask queues.",
        explanation:
          "Promises represent eventual completion or failure of an async operation. async/await is syntactic sugar over Promises that lets asynchronous code read sequentially. Microtasks (Promise.then) always run before macrotasks (setTimeout) once the call stack empties.",
        example:
          "console.log('A'); setTimeout(() => console.log('B'), 0); Promise.resolve().then(() => console.log('C')); console.log('D'); → Output: A, D, C, B.",
        keyPoints: [
          "Wrap await calls in try/catch to handle rejected Promises.",
          "Use Promise.all() to run independent async tasks concurrently.",
          "Never block the main thread with heavy synchronous loops.",
        ],
      },
    ],
    formulasOrSyntax: [
      {
        label: "Async/Await with Error Handling",
        code: "async function loadUser(id) {\n  try {\n    const res = await fetch(`/api/users/${id}`);\n    if (!res.ok) throw new Error('Request failed');\n    return await res.json();\n  } catch (err) {\n    console.error(err.message);\n  }\n}",
        note: "Handles both network rejections and non-2xx HTTP responses cleanly.",
      },
      {
        label: "Closure Factory Pattern",
        code: "const multiplyBy = (factor) => (num) => num * factor;\nconst double = multiplyBy(2);",
        note: "double retains access to factor = 2 via lexical closure.",
      },
    ],
    practicalApplications: [
      "Building responsive React UIs with hooks and async data fetching.",
      "Writing non-blocking REST APIs and microservices in Node.js.",
      "Debouncing and throttling search inputs using closures.",
      "Running parallel API requests with Promise.allSettled.",
    ],
    keyTakeaways: [
      "Use const/let and understand strict equality (=== vs ==).",
      "Master closures and explain real use cases like counters or debounce.",
      "Remember Event Loop priority: Call Stack → Microtasks → Macrotasks.",
      "Handle Promise rejections explicitly to avoid silent bugs.",
    ],
    mcqs: [
      {
        question: "What is the output order of: log(1), setTimeout(() => log(2), 0), Promise.resolve().then(() => log(3)), log(4)?",
        options: ["1, 2, 3, 4", "1, 4, 2, 3", "1, 4, 3, 2", "1, 3, 4, 2"],
        correctIndex: 2,
        explanation: "Synchronous logs run first (1, 4), then microtasks (Promise: 3), then macrotasks (setTimeout: 2).",
      },
      {
        question: "Which keyword creates a block-scoped variable that cannot be reassigned?",
        options: ["var", "let", "const", "static"],
        correctIndex: 2,
        explanation: "const is block-scoped and disallows reassigning the variable identifier.",
      },
      {
        question: "What does a closure retain access to?",
        options: [
          "Only global variables",
          "Its outer function's lexical scope",
          "Only browser DOM elements",
          "Variables from child functions",
        ],
        correctIndex: 1,
        explanation: "A closure captures references to variables from its enclosing lexical scope.",
      },
      {
        question: "What does '5' === 5 evaluate to in JavaScript?",
        options: ["true", "false", "undefined", "TypeError"],
        correctIndex: 1,
        explanation: "Strict equality (===) checks both value and type without coercion.",
      },
      {
        question: "Which method runs multiple Promises in parallel and fails fast if any one rejects?",
        options: ["Promise.all", "Promise.allSettled", "Promise.resolve", "Promise.race"],
        correctIndex: 0,
        explanation: "Promise.all resolves when all fulfill or immediately rejects upon the first rejection.",
      },
    ],
    practiceExercise: {
      title: "Build a Simple Counter Closure",
      prompt:
        "Write a function createCounter(start) that returns an object with increment(), decrement(), and getValue() methods without exposing the count variable directly.",
      hint: "Keep a local variable `let value = start` inside createCounter and return three functions that close over it.",
      sampleSolution:
        "function createCounter(start = 0) {\n  let value = start;\n  return {\n    increment: () => ++value,\n    decrement: () => --value,\n    getValue: () => value,\n  };\n}",
    },
  },
  dbms: {
    introduction:
      "Database Management Systems (DBMS) store, retrieve, and safeguard structured data reliably. Core interview concepts include normalization, ACID transactions, indexing, and SQL joins.",
    sections: [
      {
        heading: "1. ACID Properties of Transactions",
        definition:
          "A transaction is a single logical unit of work that must satisfy Atomicity, Consistency, Isolation, and Durability.",
        explanation:
          "Atomicity means all-or-nothing execution. Consistency guarantees rules and constraints stay valid. Isolation ensures concurrent transactions do not corrupt each other. Durability guarantees committed changes survive crashes.",
        example:
          "Transferring money between two bank accounts: debiting account A and crediting account B must both succeed or both roll back.",
        keyPoints: [
          "Atomicity uses undo logs for rollback.",
          "Durability uses write-ahead logs (WAL) flushed to disk.",
          "Isolation levels trade strictness for concurrency.",
        ],
      },
      {
        heading: "2. Normalization (1NF, 2NF, 3NF)",
        definition:
          "Normalization organizes tables to reduce data redundancy and prevent insertion, update, and deletion anomalies.",
        explanation:
          "1NF requires atomic values (no repeating groups). 2NF removes partial dependencies on composite keys. 3NF removes transitive dependencies (non-key attributes depending on other non-key attributes).",
        example:
          "Store Customer details in a Customers table referenced by customer_id in Orders instead of repeating the customer's address on every order row.",
        keyPoints: [
          "Higher normalization reduces redundancy but can require more joins.",
          "Strategic denormalization is sometimes used for read-heavy analytics.",
        ],
      },
      {
        heading: "3. Indexing & SQL Joins",
        definition:
          "An index is a B-Tree or hash structure that speeds up lookups; Joins combine rows from related tables based on a matching column.",
        explanation:
          "Indexes dramatically accelerate WHERE, JOIN, and ORDER BY queries, at the cost of extra disk space and slightly slower INSERT/UPDATE writes. INNER JOIN returns matching rows only; LEFT JOIN preserves all left-table rows.",
        example:
          "SELECT u.name, o.total FROM users u LEFT JOIN orders o ON u.id = o.user_id;",
        keyPoints: [
          "Never over-index every column—writes become slower.",
          "Use EXPLAIN to check whether a query uses an index or a full table scan.",
        ],
      },
    ],
    formulasOrSyntax: [
      {
        label: "Create Index & Parameterized Query",
        code: "CREATE INDEX idx_users_email ON users(email);\nSELECT id, name FROM users WHERE email = $1;",
        note: "Speeds up lookups and prevents SQL injection via bound parameters.",
      },
      {
        label: "Aggregate with GROUP BY and HAVING",
        code: "SELECT department, COUNT(*) AS emp_count\nFROM employees\nGROUP BY department\nHAVING COUNT(*) > 5;",
        note: "WHERE filters rows before grouping; HAVING filters groups after aggregation.",
      },
    ],
    practicalApplications: [
      "E-commerce order processing using ACID transactions.",
      "High-speed authentication lookups using unique email indexes.",
      "Reporting dashboards powered by SQL GROUP BY and JOIN queries.",
    ],
    keyTakeaways: [
      "Know all four ACID letters with a real-world bank transfer example.",
      "Understand the trade-off between read speed (indexes) and write overhead.",
      "Distinguish INNER JOIN vs LEFT JOIN and WHERE vs HAVING.",
      "Always use parameterized queries to prevent SQL injection.",
    ],
    mcqs: [
      {
        question: "Which ACID property ensures a transaction executes completely or not at all?",
        options: ["Atomicity", "Consistency", "Isolation", "Durability"],
        correctIndex: 0,
        explanation: "Atomicity guarantees all-or-nothing execution.",
      },
      {
        question: "Which SQL clause filters aggregated groups after GROUP BY?",
        options: ["WHERE", "HAVING", "ORDER BY", "DISTINCT"],
        correctIndex: 1,
        explanation: "HAVING filters grouped results, whereas WHERE filters individual rows first.",
      },
      {
        question: "What is the main trade-off of adding database indexes?",
        options: [
          "Faster writes, slower reads",
          "Faster reads, slower writes & extra storage",
          "Less durability",
          "Removes primary keys",
        ],
        correctIndex: 1,
        explanation: "Indexes accelerate reads but must be updated during INSERT/UPDATE/DELETE operations.",
      },
      {
        question: "Which JOIN returns all rows from the left table and matched rows from the right?",
        options: ["INNER JOIN", "LEFT JOIN", "CROSS JOIN", "SELF JOIN"],
        correctIndex: 1,
        explanation: "LEFT JOIN preserves every row from the left table, filling unmatched right columns with NULL.",
      },
      {
        question: "Third Normal Form (3NF) eliminates which type of dependency?",
        options: [
          "Primary key dependency",
          "Transitive dependency",
          "Foreign key constraint",
          "Unique index",
        ],
        correctIndex: 1,
        explanation: "3NF removes transitive dependencies where a non-key column depends on another non-key column.",
      },
    ],
    practiceExercise: {
      title: "Find Duplicate Emails",
      prompt:
        "Write an SQL query to return all email addresses that appear more than once in the `users` table.",
      hint: "Group by `email` and filter groups using `HAVING COUNT(*) > 1`.",
      sampleSolution:
        "SELECT email, COUNT(*) AS total\nFROM users\nGROUP BY email\nHAVING COUNT(*) > 1;",
    },
  },
  "oop concepts": {
    introduction:
      "Object-Oriented Programming (OOP) structures software around objects that bundle data and behavior together. The four pillars—Encapsulation, Abstraction, Inheritance, and Polymorphism—appear in nearly every technical interview.",
    sections: [
      {
        heading: "1. Encapsulation & Abstraction",
        definition:
          "Encapsulation hides internal state behind controlled methods; Abstraction exposes only essential features while hiding implementation details.",
        explanation:
          "Making fields private and providing validated getters/setters protects invariants (Encapsulation). Abstract classes and interfaces define contracts so callers interact with *what* an object does rather than *how* it works (Abstraction).",
        example:
          "A Car exposes accelerate() and brake() without requiring the driver to control fuel injection timing directly.",
        keyPoints: [
          "Encapsulation prevents invalid external mutations.",
          "Abstraction reduces coupling between modules.",
        ],
      },
      {
        heading: "2. Inheritance & Composition",
        definition:
          "Inheritance lets a subclass reuse and extend a parent class ('is-a' relationship); Composition builds classes out of other objects ('has-a' relationship).",
        explanation:
          "Inheritance reduces duplication when subtypes truly share behavior. However, overusing deep inheritance trees makes code brittle; favoring composition improves flexibility.",
        example:
          "A ElectricCar 'is-a' Car (inheritance), while a Car 'has-a' Battery (composition).",
        keyPoints: [
          "Favor composition over inheritance when behavior varies independently.",
          "Follow the Liskov Substitution Principle for safe inheritance.",
        ],
      },
      {
        heading: "3. Polymorphism",
        definition:
          "Polymorphism allows the same interface or method call to behave differently depending on the object type.",
        explanation:
          "Compile-time polymorphism uses method overloading (same name, different parameters). Runtime polymorphism uses method overriding where the subclass implementation runs via a parent reference.",
        example:
          "Calling shape.area() on Circle and Rectangle computes πr² or w×h dynamically.",
        keyPoints: [
          "Overloading is resolved at compile time; overriding at runtime.",
          "Enables extensible plugin-style architectures.",
        ],
      },
    ],
    formulasOrSyntax: [
      {
        label: "Runtime Polymorphism Example",
        code: "class Shape { area() { return 0; } }\nclass Circle extends Shape {\n  constructor(r) { super(); this.r = r; }\n  area() { return Math.PI * this.r * this.r; }\n}",
        note: "Calling area() invokes the specific subclass implementation at runtime.",
      },
    ],
    practicalApplications: [
      "GUI frameworks using base Component classes.",
      "Payment gateways implementing a shared PaymentProcessor interface.",
      "Game engines modeling entities via composition.",
    ],
    keyTakeaways: [
      "Memorize all 4 pillars with one crisp real-world example each.",
      "Clearly explain Overloading vs Overriding.",
      "Know why composition is often safer than deep inheritance.",
    ],
    mcqs: [
      {
        question: "Hiding internal object fields and exposing getters/setters is known as:",
        options: ["Polymorphism", "Encapsulation", "Inheritance", "Recursion"],
        correctIndex: 1,
        explanation: "Encapsulation bundles data with methods and restricts direct access to internal state.",
      },
      {
        question: "Method overriding is an example of:",
        options: ["Compile-time polymorphism", "Runtime polymorphism", "Encapsulation", "Static binding"],
        correctIndex: 1,
        explanation: "The overridden method invoked is determined at runtime based on the actual object type.",
      },
      {
        question: "Which relationship does Composition represent?",
        options: ["is-a", "has-a", "calls-a", "inherits-from"],
        correctIndex: 1,
        explanation: "Composition expresses a has-a relationship by holding component objects.",
      },
      {
        question: "Which pillar focuses on exposing only essential behavior while hiding complex details?",
        options: ["Abstraction", "Inheritance", "Overloading", "Serialization"],
        correctIndex: 0,
        explanation: "Abstraction separates interface from implementation details.",
      },
      {
        question: "What is true about method overloading?",
        options: [
          "Requires inheritance across two classes",
          "Uses same method name with different parameter lists",
          "Can only return void",
          "Occurs only at runtime",
        ],
        correctIndex: 1,
        explanation: "Overloaded methods share a name in the same class with different parameter signatures.",
      },
    ],
    practiceExercise: {
      title: "Design a Payment Interface",
      prompt:
        "Design a simple Payment class hierarchy with a base PaymentMethod and two subclasses (CardPayment and UpiPayment) implementing pay(amount).",
      hint: "Give both subclasses the same pay(amount) signature so callers can invoke them polymorphically.",
      sampleSolution:
        "class PaymentMethod { pay(amount) { throw new Error('Implement pay()'); } }\nclass CardPayment extends PaymentMethod { pay(amount) { return `Paid ${amount} via Card`; } }\nclass UpiPayment extends PaymentMethod { pay(amount) { return `Paid ${amount} via UPI`; } }",
    },
  },
};

function buildGeneralReferenceLesson({ topicName, level = "Beginner", targetRole = "Software Engineer" }) {
  const cleanName = String(topicName || "Core Concept").trim();
  const key = cleanName.toLowerCase();

  for (const [pattern, lesson] of Object.entries(REFERENCE_LESSONS)) {
    if (key === pattern || key.includes(pattern) || pattern.includes(key)) {
      return {
        ...lesson,
        generatedWithAI: false,
        generatedAt: new Date(),
      };
    }
  }

  return {
    introduction: `${cleanName} is an important ${level.toLowerCase()}-level topic for ${targetRole} interviews. This structured study guide covers the core definition, practical workflow, common pitfalls, and interview readiness checks.`,
    sections: [
      {
        heading: `1. Fundamentals of ${cleanName}`,
        definition: `${cleanName} refers to the core concepts, patterns, and design trade-offs used to solve problems in this area reliably and efficiently.`,
        explanation: `Start by understanding the problem ${cleanName} solves, its core terminology, and how it fits into a real software system. Once the mental model is clear, compare alternative approaches by speed, reliability, maintainability, and edge cases.`,
        example: `When explaining ${cleanName} in an interview, frame your answer as: (1) What it is, (2) When to use it, (3) A concrete real-world example, and (4) Key trade-offs.`,
        keyPoints: [
          `Define ${cleanName} in one clear sentence before diving into details.`,
          "Connect every concept back to a practical system or coding example.",
          "Always mention one trade-off or limitation to demonstrate senior thinking.",
        ],
      },
      {
        heading: `2. How ${cleanName} Works in Practice`,
        definition: `Applying ${cleanName} effectively requires breaking requirements into clear steps and validating assumptions early.`,
        explanation: `In production applications, engineers evaluate constraints such as scale, latency, error handling, and security. Practice walking through a small example step by step before scaling up to complex scenarios.`,
        example: `Sketch the inputs, main processing steps, expected outputs, and failure modes for a minimal ${cleanName} scenario.`,
        keyPoints: [
          "Validate inputs and handle edge cases explicitly.",
          "Prefer simple, readable designs over premature optimization.",
          "Measure results before introducing extra complexity.",
        ],
      },
      {
        heading: `3. Interview Best Practices for ${cleanName}`,
        definition: `Strong candidates communicate clearly, ask clarifying questions, and verify their solution against edge cases.`,
        explanation: `Avoid jumping immediately into memorization. Clarify requirements first, outline your approach, discuss time/space or architectural trade-offs, and review how your solution behaves under failure or heavy load.`,
        example: `Finish your explanation by highlighting how you would test, monitor, and improve your ${cleanName} implementation.`,
        keyPoints: [
          "Clarify scope and constraints early.",
          "Think aloud so the interviewer follows your reasoning.",
          "Re-attempt questions you miss in Practice Mode to lock in mastery.",
        ],
      },
    ],
    formulasOrSyntax: [
      {
        label: "4-Step Interview Answer Framework",
        code: "1. Define   -> Crisp 1-sentence explanation\n2. Apply    -> Concrete example or snippet\n3. Tradeoff -> Pros, cons & alternatives\n4. EdgeCase -> Failure modes & scaling",
        note: `Use this structure whenever you are asked about ${cleanName}.`,
      },
    ],
    practicalApplications: [
      `Used in real-world ${targetRole} projects to improve reliability and clarity.`,
      `Frequently tested in technical MCQ, coding, and system discussion rounds.`,
      "Forms a prerequisite for more advanced architecture and optimization topics.",
    ],
    keyTakeaways: [
      `Understand the core purpose of ${cleanName} before memorizing details.`,
      "Always pair definitions with a concrete example.",
      "Compare at least one alternative and explain the trade-off.",
      "Use the 5 MCQs below and Practice Mode to test recall.",
    ],
    mcqs: [
      {
        question: `What is the best first step when answering an interview question about ${cleanName}?`,
        options: [
          "Jump straight into complex code without context",
          "Give a clear definition and clarify requirements",
          "Skip edge cases entirely",
          "Avoid mentioning trade-offs",
        ],
        correctIndex: 1,
        explanation: "Starting with a crisp definition and clarifying constraints sets up a structured, accurate answer.",
      },
      {
        question: `Why do interviewers ask about trade-offs related to ${cleanName}?`,
        options: [
          "To test memorization of trivia",
          "To evaluate engineering judgment across alternatives",
          "To discourage simple solutions",
          "To ignore performance completely",
        ],
        correctIndex: 1,
        explanation: "Every engineering choice balances pros, cons, complexity, and constraints.",
      },
      {
        question: "Which approach helps retain a new technical concept most effectively?",
        options: [
          "Reading passively once",
          "Combining concepts with active examples and practice",
          "Skipping exercises",
          "Memorizing answers without understanding",
        ],
        correctIndex: 1,
        explanation: "Active recall and hands-on exercises strengthen long-term understanding.",
      },
      {
        question: `When applying ${cleanName} in production, what should always be handled explicitly?`,
        options: [
          "Only the happy path",
          "Edge cases and error handling",
          "Comments only",
          "Unused variables",
        ],
        correctIndex: 1,
        explanation: "Production software must handle invalid inputs, edge cases, and failure states cleanly.",
      },
      {
        question: "What should you do after completing a lesson topic?",
        options: [
          "Never revisit it",
          "Mark it complete and test yourself with practice questions",
          "Skip directly to unrelated topics",
          "Delete your progress",
        ],
        correctIndex: 1,
        explanation: "Verifying understanding with practice questions confirms true readiness before moving on.",
      },
    ],
    practiceExercise: {
      title: `Explain ${cleanName} in Your Own Words`,
      prompt: `Write a short 4-line summary covering: (1) What ${cleanName} is, (2) A real example, (3) One advantage, and (4) One limitation or edge case.`,
      hint: "Keep it concise enough that you could deliver it aloud in 60 seconds during an interview.",
      sampleSolution: `1. Definition: State the core purpose of ${cleanName}.\n2. Example: Describe one real project scenario where it is applied.\n3. Advantage: Note the primary benefit (speed, safety, clarity, or scalability).\n4. Limitation: Mention one trade-off or situation where another approach works better.`,
    },
    generatedWithAI: false,
    generatedAt: new Date(),
  };
}

module.exports = { buildGeneralReferenceLesson };
