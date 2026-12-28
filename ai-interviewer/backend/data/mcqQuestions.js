const MCQ_BANK = [
  {
    id: "mcq-react-useeffect-cleanup",
    question:
      "In React, when does the cleanup function returned by a useEffect hook execute?",
    topic: "React Hooks",
    difficulty: "Easy",
    roles: ["Frontend Developer", "Full Stack Developer"],
    skills: ["React", "JavaScript", "TypeScript"],
    options: [
      "Only once when the application shuts down",
      "Before re-running the effect for changed dependencies and when the component unmounts",
      "Only after the component has unmounted and never between re-renders",
      "Before the very first render of the component",
    ],
    correctIndex: 1,
    explanation:
      "React runs the previous cleanup before executing the effect on subsequent dependency updates and once when the component unmounts.",
  },
  {
    id: "mcq-js-event-loop",
    question:
      "In JavaScript (Browser / Node.js), which queue has higher priority after the current call stack clears?",
    topic: "JavaScript Runtime",
    difficulty: "Medium",
    roles: ["Frontend Developer", "Backend Developer", "Full Stack Developer"],
    skills: ["JavaScript", "Node.js", "TypeScript"],
    options: [
      "setTimeout / Macrotask queue runs before Promises",
      "Microtask queue (Promise callbacks) drains before the next macrotask",
      "UI repaint callbacks always preempt microtasks",
      "setInterval callbacks interrupt synchronous loops",
    ],
    correctIndex: 1,
    explanation:
      "Microtasks (Promise.then/catch/finally, queueMicrotask) drain completely before the event loop moves to the next macrotask.",
  },
  {
    id: "mcq-css-specificity",
    question:
      "Which CSS selector carries the highest specificity among the following?",
    topic: "CSS & Styling",
    difficulty: "Easy",
    roles: ["Frontend Developer", "Full Stack Developer"],
    skills: ["CSS", "HTML", "Bootstrap", "Tailwind CSS"],
    options: [
      "div.card ul li.active",
      ".nav-menu .nav-item > a:hover",
      "#header .nav-btn",
      "section article p::first-line",
    ],
    correctIndex: 2,
    explanation:
      "#header .nav-btn includes an ID selector (1,1,0), beating any combination of class/pseudo-class/element selectors.",
  },
  {
    id: "mcq-rest-idempotency",
    question: "Which HTTP method is guaranteed to be idempotent by specification?",
    topic: "REST APIs",
    difficulty: "Easy",
    roles: [
      "Backend Developer",
      "Full Stack Developer",
      "Java Developer",
      "Python Developer",
    ],
    skills: ["REST API", "Express", "Node.js", "FastAPI", "Spring Boot"],
    options: ["POST", "PUT", "CONNECT", "PATCH with relative increments"],
    correctIndex: 1,
    explanation:
      "Repeating an identical PUT request replaces the resource state identically each time, whereas POST creates new resources or side effects.",
  },
  {
    id: "mcq-mongo-index",
    question:
      "What is the primary trade-off of adding multiple secondary B-tree indexes to a high-write MongoDB collection?",
    topic: "Databases & Indexing",
    difficulty: "Medium",
    roles: ["Backend Developer", "Full Stack Developer", "Data Scientist"],
    skills: ["MongoDB", "SQL", "PostgreSQL", "MySQL"],
    options: [
      "Read queries become O(n) scans",
      "Every insert, update, or delete must update additional index structures, increasing write overhead and storage",
      "Documents can no longer contain nested objects",
      "Aggregation pipelines stop working on indexed fields",
    ],
    correctIndex: 1,
    explanation:
      "Indexes speed up reads/filters dramatically, at the cost of extra disk/RAM usage and slower writes because every index must stay updated.",
  },
  {
    id: "mcq-jwt-storage",
    question:
      "Which HTTP status code should a REST API return when a request lacks valid authentication credentials?",
    topic: "Authentication & Security",
    difficulty: "Easy",
    roles: [
      "Frontend Developer",
      "Backend Developer",
      "Full Stack Developer",
      "Java Developer",
      "Python Developer",
    ],
    skills: ["Express", "Node.js", "REST API", "Spring Boot", "Django"],
    options: [
      "400 Bad Request",
      "401 Unauthorized",
      "404 Not Found",
      "409 Conflict",
    ],
    correctIndex: 1,
    explanation:
      "HTTP 401 indicates missing or invalid authentication credentials, while 403 indicates authenticated access is forbidden.",
  },
  {
    id: "mcq-java-hashmap",
    question:
      "In Java 8+, what happens to a HashMap bucket when hash collisions exceed the treeify threshold (and table capacity >= 64)?",
    topic: "Java Collections",
    difficulty: "Medium",
    roles: ["Java Developer", "Backend Developer"],
    skills: ["Java", "Data Structures", "OOP", "Spring Boot"],
    options: [
      "HashMap throws ConcurrentModificationException",
      "The linked list bucket converts into a balanced Red-Black Tree for O(log n) lookup",
      "Duplicate keys overwrite unrelated buckets",
      "HashMap immediately stops accepting new entries",
    ],
    correctIndex: 1,
    explanation:
      "Java 8+ converts high-collision linked-list buckets into balanced trees (TREEIFY_THRESHOLD = 8), improving worst-case lookup from O(n) to O(log n).",
  },
  {
    id: "mcq-java-equals-hashcode",
    question:
      "Why must overriding equals() in Java generally be paired with overriding hashCode()?",
    topic: "Core Java & OOP",
    difficulty: "Medium",
    roles: ["Java Developer", "Backend Developer"],
    skills: ["Java", "OOP"],
    options: [
      "Otherwise the compiler refuses to build the class",
      "Equal objects must return equal hash codes so hash-based collections (HashMap, HashSet) locate them in the same bucket",
      "Because hashCode() determines object garbage collection order",
      "It is only required for primitive wrapper types",
    ],
    correctIndex: 1,
    explanation:
      "Violating the equals/hashCode contract causes HashMap/HashSet lookups to miss logically equal keys.",
  },
  {
    id: "mcq-python-gil",
    question:
      "What is the primary practical effect of CPython's Global Interpreter Lock (GIL)?",
    topic: "Python Internals",
    difficulty: "Medium",
    roles: ["Python Developer", "Data Scientist", "Machine Learning Engineer"],
    skills: ["Python", "FastAPI", "Django", "Flask"],
    options: [
      "Python processes cannot open network sockets concurrently",
      "Only one thread executes Python bytecode at a time per process, making multiprocessing preferable for CPU-bound work",
      "Asyncio coroutines cannot perform concurrent I/O",
      "Python dictionaries lose thread-safety for all operations",
    ],
    correctIndex: 1,
    explanation:
      "Threads in one CPython process share the GIL so CPU-bound tasks parallelize via multiprocessing or native C extensions, while I/O-bound work scales well with asyncio or threads.",
  },
  {
    id: "mcq-python-mutable-default",
    question:
      "What happens in Python when a function is defined as `def append_item(x, items=[]): items.append(x); return items`?",
    topic: "Python Fundamentals",
    difficulty: "Easy",
    roles: ["Python Developer", "Backend Developer", "Data Scientist"],
    skills: ["Python"],
    options: [
      "Python raises SyntaxError at compile time",
      "A brand-new list is allocated on every call",
      "The same default list object is shared across calls that omit `items`",
      "items becomes an immutable tuple",
    ],
    correctIndex: 2,
    explanation:
      "Default argument values in Python are evaluated once at function definition time, so mutable defaults persist across calls.",
  },
  {
    id: "mcq-ml-data-leakage",
    question:
      "Why must feature standardization (fit_transform on StandardScaler) be fit ONLY on the training split rather than the entire dataset?",
    topic: "Machine Learning Best Practices",
    difficulty: "Medium",
    roles: ["Data Scientist", "Machine Learning Engineer"],
    skills: ["Scikit-learn", "Python", "NumPy", "Pandas", "Machine Learning"],
    options: [
      "Test data causes floating-point overflow during division",
      "Fitting on all data leaks validation/test distribution statistics into training, inflating evaluation metrics",
      "StandardScaler only supports single-column arrays on validation sets",
      "Training sets must always have higher variance than test sets",
    ],
    correctIndex: 1,
    explanation:
      "Computing mean/variance across the full dataset introduces data leakage from the test set into preprocessing.",
  },
  {
    id: "mcq-ml-imbalance-metric",
    question:
      "When evaluating a fraud-detection classifier where only 1% of transactions are fraudulent, why is Accuracy alone misleading?",
    topic: "Model Evaluation",
    difficulty: "Easy",
    roles: ["Data Scientist", "Machine Learning Engineer"],
    skills: ["Machine Learning", "PyTorch", "TensorFlow", "Scikit-learn"],
    options: [
      "Accuracy cannot be computed on binary labels",
      "A trivial model predicting 0 for every transaction achieves 99% accuracy while catching 0% of fraud",
      "Precision and Recall are always identical to Accuracy",
      "Confusion matrices only work for regression tasks",
    ],
    correctIndex: 1,
    explanation:
      "On heavily imbalanced classes, Precision, Recall, F1-score, or PR-AUC reflect minority-class detection far better than raw accuracy.",
  },
  {
    id: "mcq-sql-join",
    question:
      "What does a LEFT JOIN between table A (left) and table B (right) guarantee?",
    topic: "SQL & Databases",
    difficulty: "Easy",
    roles: ["Backend Developer", "Full Stack Developer", "Data Scientist"],
    skills: ["SQL", "PostgreSQL", "MySQL", "Databases"],
    options: [
      "Only rows matching in both A and B are kept",
      "Every row from A is preserved, with NULL values for B columns when no match exists in B",
      "Every row from both A and B is preserved unconditionally",
      "Rows in A without matches in B are deleted",
    ],
    correctIndex: 1,
    explanation:
      "LEFT JOIN retains all rows from the left table and fills unmatched right-table columns with NULL.",
  },
  {
    id: "mcq-dsa-complexity",
    question:
      "Which data structure gives O(1) average-case lookup, insertion, and deletion for key-value pairs?",
    topic: "Data Structures & Algorithms",
    difficulty: "Easy",
    roles: [
      "Frontend Developer",
      "Backend Developer",
      "Full Stack Developer",
      "Java Developer",
      "Python Developer",
    ],
    skills: ["Data Structures", "Algorithms", "JavaScript", "Python", "Java"],
    options: [
      "Singly Linked List",
      "Binary Search Tree (unbalanced)",
      "Hash Table / HashMap",
      "Min-Heap",
    ],
    correctIndex: 2,
    explanation:
      "Hash tables provide O(1) average-time insert, lookup, and delete via hash bucket indexing.",
  },
  {
    id: "mcq-binary-search-complexity",
    question:
      "What is the worst-case time complexity of binary search on a sorted array of n elements?",
    topic: "Algorithms",
    difficulty: "Easy",
    roles: ["Frontend Developer", "Backend Developer", "Full Stack Developer", "Java Developer", "Python Developer"],
    skills: ["Algorithms", "Data Structures"],
    options: ["O(1)", "O(log n)", "O(n)", "O(n log n)"],
    correctIndex: 1,
    explanation:
      "Binary search halves the remaining search space on each comparison, giving O(log n) worst-case time.",
  },
  {
    id: "mcq-cors-preflight",
    question:
      "Which HTTP method do browsers automatically send for a CORS preflight request?",
    topic: "Web Security & HTTP",
    difficulty: "Medium",
    roles: ["Frontend Developer", "Backend Developer", "Full Stack Developer"],
    skills: ["JavaScript", "Express", "Node.js", "REST API"],
    options: ["HEAD", "OPTIONS", "TRACE", "GET"],
    correctIndex: 1,
    explanation:
      "Browsers send an HTTP OPTIONS preflight request with Access-Control-Request-* headers before non-simple cross-origin requests.",
  },
  {
    id: "mcq-react-key-prop",
    question:
      "Why is using an array index as the React `key` prop discouraged for dynamic lists that reorder or delete items?",
    topic: "React Rendering",
    difficulty: "Easy",
    roles: ["Frontend Developer", "Full Stack Developer"],
    skills: ["React", "JavaScript", "TypeScript"],
    options: [
      "It causes a syntax error in JSX",
      "React may reuse DOM nodes and local state for the wrong items after reordering or deletion",
      "Array indices prevent CSS styles from applying",
      "Keys must always be numeric UUIDs",
    ],
    correctIndex: 1,
    explanation:
      "Keys track element identity across renders. Reordering items shifts array indices and mismatches component state.",
  },
  {
    id: "mcq-acid-atomicity",
    question:
      "In database transactions (ACID), what does Atomicity guarantee?",
    topic: "Database Transactions",
    difficulty: "Easy",
    roles: ["Backend Developer", "Full Stack Developer", "Java Developer", "Python Developer"],
    skills: ["SQL", "PostgreSQL", "MySQL", "MongoDB", "Databases"],
    options: [
      "Queries always execute in parallel across shards",
      "All operations in a transaction succeed together or are completely rolled back as a single unit",
      "Data is automatically encrypted at rest",
      "Reads never see indexes",
    ],
    correctIndex: 1,
    explanation:
      "Atomicity ensures all-or-nothing transaction execution so partial updates are never committed.",
  },
  {
    id: "mcq-git-rebase-vs-merge",
    question:
      "What is the main difference between `git merge` and `git rebase` when integrating commits from a base branch?",
    topic: "Version Control",
    difficulty: "Easy",
    roles: ["Frontend Developer", "Backend Developer", "Full Stack Developer", "Java Developer", "Python Developer"],
    skills: ["Git"],
    options: [
      "git merge deletes commit history while rebase keeps duplicate merge commits",
      "git merge preserves branch history with a merge commit; git rebase replays commits on top of the target branch for a linear history",
      "git rebase can only be used on empty branches",
      "git merge only updates uncommitted files",
    ],
    correctIndex: 1,
    explanation:
      "Merge creates a new merge commit tying both histories; rebase rewrites your branch commits onto the tip of the target branch.",
  },
  {
    id: "mcq-http-409",
    question:
      "Which HTTP status code best represents a duplicate submission or resource state conflict?",
    topic: "REST APIs",
    difficulty: "Easy",
    roles: ["Backend Developer", "Full Stack Developer", "Java Developer", "Python Developer"],
    skills: ["REST API", "Express", "Node.js", "Spring Boot", "FastAPI"],
    options: ["204 No Content", "301 Moved Permanently", "409 Conflict", "500 Internal Server Error"],
    correctIndex: 2,
    explanation:
      "HTTP 409 Conflict signals that the request conflicts with the current state of the target resource.",
  },
  {
    id: "mcq-stack-lifo",
    question:
      "Which ordering discipline does a Stack data structure follow?",
    topic: "Data Structures",
    difficulty: "Easy",
    roles: ["Frontend Developer", "Backend Developer", "Full Stack Developer", "Java Developer", "Python Developer"],
    skills: ["Data Structures", "Algorithms"],
    options: [
      "FIFO (First-In, First-Out)",
      "LIFO (Last-In, First-Out)",
      "Priority-based only",
      "Random eviction",
    ],
    correctIndex: 1,
    explanation:
      "A stack pushes and pops from the top element, following Last-In, First-Out ordering.",
  },
  {
    id: "mcq-js-closure",
    question:
      "What is a closure in JavaScript?",
    topic: "JavaScript Core",
    difficulty: "Easy",
    roles: ["Frontend Developer", "Backend Developer", "Full Stack Developer"],
    skills: ["JavaScript", "TypeScript", "Node.js", "React"],
    options: [
      "A function that cannot accept parameters",
      "A function bundled with references to its lexical outer scope, allowing access to outer variables after the outer function returns",
      "A browser-only syntax for ending HTTP requests",
      "An immutable JSON object",
    ],
    correctIndex: 1,
    explanation:
      "Closures preserve access to lexical variables defined in enclosing scopes even after the outer function finishes executing.",
  },
  {
    id: "mcq-sql-where-having",
    question:
      "In SQL, when should you use `HAVING` instead of `WHERE`?",
    topic: "SQL Queries",
    difficulty: "Medium",
    roles: ["Backend Developer", "Full Stack Developer", "Data Scientist"],
    skills: ["SQL", "PostgreSQL", "MySQL", "Databases"],
    options: [
      "When filtering individual rows before grouping",
      "When filtering aggregated groups produced by `GROUP BY`",
      "When sorting output rows alphabetically",
      "When deleting duplicate tables",
    ],
    correctIndex: 1,
    explanation:
      "WHERE filters rows prior to aggregation, whereas HAVING filters grouped results after GROUP BY.",
  },
  {
    id: "mcq-docker-container",
    question:
      "How does a Docker container primarily differ from a traditional virtual machine (VM)?",
    topic: "DevOps & Deployment",
    difficulty: "Medium",
    roles: ["Backend Developer", "Full Stack Developer", "Java Developer", "Python Developer"],
    skills: ["Docker", "Kubernetes", "DevOps"],
    options: [
      "Containers require a separate full guest OS kernel for each app",
      "Containers share the host OS kernel using namespaces and cgroups for lightweight isolation",
      "Containers can only run static HTML files",
      "Virtual machines cannot run on Linux servers",
    ],
    correctIndex: 1,
    explanation:
      "Containers isolate processes via Linux namespaces/cgroups while sharing the host kernel, making them faster and lighter than VMs.",
  },
  {
    id: "mcq-xss-prevention",
    question:
      "Which practice is most effective at preventing Cross-Site Scripting (XSS) when rendering user-generated text in a web app?",
    topic: "Application Security",
    difficulty: "Medium",
    roles: ["Frontend Developer", "Backend Developer", "Full Stack Developer"],
    skills: ["JavaScript", "React", "HTML", "Express", "Security"],
    options: [
      "Injecting raw HTML directly with innerHTML or dangerouslySetInnerHTML",
      "Output escaping / safe text binding and strict Content Security Policy (CSP)",
      "Storing passwords in localStorage",
      "Disabling HTTPS on development routes",
    ],
    correctIndex: 1,
    explanation:
      "Treating untrusted text as plain text (escaping HTML) combined with CSP prevents injected scripts from executing.",
  },
  {
    id: "mcq-promise-allsettled",
    question:
      "How does `Promise.allSettled()` differ from `Promise.all()` in JavaScript?",
    topic: "Async JavaScript",
    difficulty: "Medium",
    roles: ["Frontend Developer", "Backend Developer", "Full Stack Developer"],
    skills: ["JavaScript", "Node.js", "TypeScript"],
    options: [
      "Promise.allSettled rejects immediately on the first failed promise",
      "Promise.allSettled waits for every promise to finish and returns an array describing each fulfilled or rejected outcome",
      "Promise.allSettled runs promises strictly one after another",
      "Promise.all ignores rejected promises completely",
    ],
    correctIndex: 1,
    explanation:
      "Unlike Promise.all (which fails fast on the first rejection), Promise.allSettled resolves once every promise settles with status objects.",
  },
];

function sanitizeMcqForClient(q, { revealAnswers = false } = {}) {
  const base = {
    index: q.index,
    questionId: q.questionId || q.id,
    question: q.question,
    topic: q.topic || "",
    difficulty: q.difficulty || "Medium",
    options: Array.isArray(q.options) ? q.options : [],
    sourceType: q.sourceType || "",
  };
  if (revealAnswers) {
    base.correctIndex = q.correctIndex;
    base.explanation = q.explanation || "";
  }
  return base;
}

function getMcqQuestionsForSetup({
  role = "Full Stack Developer",
  difficulty = "Medium",
  totalQuestions = 20,
  resumeSkills = [],
  selectedTopics = [],
  mockMode = "combined",
} = {}) {
  const count = Math.min(Math.max(Number(totalQuestions) || 20, 1), MCQ_BANK.length);
  const normDiff = String(difficulty || "Medium").trim().toLowerCase();
  const skillSet = new Set(
    (resumeSkills || []).map((s) => String(s || "").trim().toLowerCase())
  );
  const topicTokens = (selectedTopics || [])
    .map((t) => String(t || "").trim().toLowerCase())
    .filter(Boolean);

  const scored = MCQ_BANK.map((q) => {
    let resumeScore = 0;
    let topicScore = 0;
    const hay = `${q.topic} ${q.question} ${(q.skills || []).join(" ")}`.toLowerCase();

    if ((q.roles || []).includes(role)) topicScore += 6;
    if (normDiff !== "mixed" && String(q.difficulty || "").toLowerCase() === normDiff) {
      topicScore += 6;
    }
    for (const s of q.skills || []) {
      if (skillSet.has(s.toLowerCase())) resumeScore += 10;
    }
    for (const t of topicTokens) {
      const first = t.split(" ")[0];
      if (hay.includes(t) || (first.length >= 2 && hay.includes(first))) {
        topicScore += 12;
      }
    }

    const totalScore =
      mockMode === "resume"
        ? resumeScore * 1.4 + topicScore * 0.4 + Math.random() * 1.5
        : mockMode === "topic"
        ? topicScore * 1.4 + Math.random() * 1.5
        : resumeScore * 1.3 + topicScore * 1.0 + Math.random() * 1.5;

    const sourceType =
      mockMode === "resume"
        ? "resume"
        : mockMode === "topic"
        ? "topic"
        : resumeScore > 0
        ? "resume"
        : "topic";

    return { q, score: totalScore, sourceType };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, count).map((item, idx) => ({
    index: idx,
    questionId: item.q.id,
    question: item.q.question,
    topic: item.q.topic,
    difficulty: item.q.difficulty,
    options: item.q.options,
    correctIndex: item.q.correctIndex,
    explanation: item.q.explanation,
    sourceType: item.sourceType,
  }));
}

module.exports = {
  MCQ_BANK,
  sanitizeMcqForClient,
  getMcqQuestionsForSetup,
};
