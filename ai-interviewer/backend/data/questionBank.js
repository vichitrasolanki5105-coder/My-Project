const ROLE_TECHNICAL_QUESTIONS = {
  "Frontend Developer": [
    "Explain the difference between the virtual DOM and the real DOM in React.",
    "How do React hooks like useEffect and useMemo prevent unnecessary re-renders?",
    "What is the difference between CSS Grid and Flexbox, and when do you use each?",
    "Explain event delegation in JavaScript and why it improves performance.",
    "How does browser rendering work from HTML/CSS parsing to paint?",
    "What are React Server Components vs. Client Components?",
    "Explain closures in JavaScript with a practical frontend use case.",
    "How do you optimize Core Web Vitals (LCP, INP, CLS) in a production web app?",
    "What is the difference between localStorage, sessionStorage, and HTTP-only cookies?",
    "Explain accessibility (a11y) best practices when building custom modals or carousels.",
    "How do debouncing and throttling differ, and where would you apply each?",
    "Describe how CORS works in browsers and how preflight requests are triggered.",
    "What strategies do you use for state management across large React applications?",
    "Explain code splitting and lazy loading in Vite or modern bundlers.",
    "How do you prevent XSS and CSRF vulnerabilities in a frontend application?",
  ],
  "Backend Developer": [
    "Explain the Node.js event loop and how asynchronous I/O is handled.",
    "What is the difference between SQL and NoSQL databases, and when would you pick MongoDB?",
    "How do you design idempotent REST APIs and handle retries safely?",
    "Explain JWT authentication, token expiration, and refresh token rotation.",
    "How do database indexes improve query performance and what are their trade-offs?",
    "Describe rate limiting strategies and how you protect APIs against abuse.",
    "How does Express middleware execute, and how do you structure centralized error handling?",
    "What is the N+1 query problem and how do you resolve it?",
    "Explain horizontal vs. vertical scaling and stateless backend architecture.",
    "How do you secure sensitive credentials and environment variables in production?",
    "Explain ACID properties vs. eventual consistency in distributed systems.",
    "How would you implement pagination (cursor vs. offset) for a large dataset?",
    "What is connection pooling and why is it critical for database performance?",
    "Describe how you handle file uploads, validation, and streaming efficiently.",
    "How do you monitor, log, and debug latency spikes in production APIs?",
  ],
  "Java Developer": [
    "Explain the principles of Object-Oriented Programming with Java examples.",
    "What is the difference between an interface and an abstract class in modern Java?",
    "How does Java garbage collection work and what are the common GC algorithms?",
    "Explain the Java Collections Framework: HashMap vs. ConcurrentHashMap.",
    "What is the difference between checked and unchecked exceptions in Java?",
    "How do Java Streams and lambda expressions improve collection processing?",
    "Explain multithreading, synchronized blocks, and CompletableFuture in Java.",
    "What are the core features of Spring Boot and dependency injection?",
    "Explain the difference between == and .equals() along with hashCode contract.",
    "How does JVM memory management divide heap, stack, and metaspace?",
    "What is Hibernate / JPA lazy vs. eager loading?",
    "How do you design thread-safe singleton or immutable classes in Java?",
    "Explain REST controller exception handling with @ControllerAdvice.",
    "What are Java records and sealed classes, and when should you use them?",
    "How do you write unit and integration tests using JUnit and Mockito?",
  ],
  "Python Developer": [
    "Explain the difference between lists, tuples, sets, and dictionaries in Python.",
    "What is the Global Interpreter Lock (GIL) and how does it affect concurrency?",
    "Explain Python decorators and provide a real-world example.",
    "How do generators and the yield keyword improve memory efficiency?",
    "What is the difference between async/await (asyncio), threading, and multiprocessing?",
    "Explain how Python manages memory and reference counting.",
    "What are context managers (with statement) and how do you implement one?",
    "How do you structure a clean REST API in FastAPI or Django?",
    "Explain *args and **kwargs and common pitfalls with mutable default arguments.",
    "How do virtual environments and dependency locking protect Python projects?",
    "What is the difference between deep copy and shallow copy in Python?",
    "Explain list comprehensions vs. generator expressions.",
    "How do you handle database migrations and ORM optimization in Python?",
    "What tools and practices do you use for testing and type checking (pytest, mypy)?",
    "How do you profile and optimize slow Python functions?",
  ],
  "Data Scientist": [
    "Explain the bias-variance tradeoff and how it affects model generalization.",
    "What is the difference between supervised, unsupervised, and reinforcement learning?",
    "How do you handle class imbalance in a classification dataset?",
    "Explain precision, recall, F1-score, and ROC-AUC, and when each matters most.",
    "How does regularization (L1 Lasso vs. L2 Ridge) prevent overfitting?",
    "Walk through how you clean, impute, and engineer features from messy real-world data.",
    "Explain gradient boosting (XGBoost/LightGBM) vs. random forests.",
    "What is cross-validation and why is data leakage dangerous during preprocessing?",
    "How do you design and evaluate an A/B test in production?",
    "Explain p-values, confidence intervals, and statistical power clearly.",
    "How do dimensionality reduction techniques like PCA work?",
    "How do you monitor model drift after deploying an ML model to production?",
    "Explain the architecture and intuition behind transformers and attention.",
    "How would you handle outliers in regression vs. tree-based models?",
    "Describe how you communicate complex model findings to non-technical stakeholders.",
  ],
  "Full Stack Developer": [
    "Walk through the end-to-end flow of an authenticated request from React to MongoDB.",
    "How do you structure shared validation between frontend forms and backend APIs?",
    "Explain REST vs. GraphQL trade-offs for a multi-client web application.",
    "How do you design a MongoDB schema for one-to-many vs. many-to-many relationships?",
    "Explain JWT security best practices, CORS configuration, and CSRF protection.",
    "How do you optimize both frontend bundle size and backend API response latency?",
    "Describe how you handle errors gracefully across React UI and Express middleware.",
    "What is caching (Redis, HTTP cache headers), and how do you invalidate stale data?",
    "How do you manage environment configuration across development and production?",
    "Explain CI/CD pipelines and automated testing for a full-stack JavaScript app.",
    "How do WebSockets differ from Server-Sent Events and polling?",
    "How would you debug a slow page load that could be caused by UI, API, or DB?",
    "Explain database indexing and query optimization for user dashboards.",
    "How do you ensure responsive design and accessibility across desktop and mobile?",
    "Describe a challenging full-stack bug you diagnosed and resolved.",
  ],
};

const GENERAL_TECHNICAL_QUESTIONS = [
  "Tell me about yourself and your technical background.",
  "Explain the time complexity of binary search and when it applies.",
  "What is the difference between an array and a linked list?",
  "Explain the difference between a stack and a queue with real use cases.",
  "How do you approach debugging a complex production issue step by step?",
];

const HR_QUESTIONS = [
  "Tell me about yourself and what motivates you in your career.",
  "Describe a challenging project you worked on and how you overcame obstacles.",
  "Tell me about a time you received constructive criticism and how you responded.",
  "How do you prioritize tasks when multiple deadlines compete for your attention?",
  "Describe a situation where you had a disagreement with a teammate and how you resolved it.",
  "What is your biggest professional strength, and can you share an example?",
  "Tell me about a mistake or failure you experienced and what you learned from it.",
  "Why are you interested in this role and our engineering culture?",
  "How do you stay up to date with rapidly evolving technologies?",
  "Describe a time you took ownership of a problem outside your immediate responsibilities.",
  "How do you explain technical concepts to non-technical stakeholders?",
  "Tell me about a time you had to learn a new tool or skill under tight time pressure.",
  "What kind of work environment helps you do your best work?",
  "Where do you see your career progressing over the next two to three years?",
  "Do you have a story about mentoring or helping a colleague succeed?",
  "How do you handle ambiguity when project requirements are still evolving?",
  "Tell me about a goal you set for yourself and how you achieved it.",
  "How do you maintain code quality while moving fast on product features?",
  "What distinguishes a great team player in your experience?",
  "What questions would you ask an interviewer to evaluate a team or role?",
];

function shuffleArray(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Selects varied, non-repeating tailored questions based on role, type, difficulty, and count.
 */
function getQuestionsForSetup({ role, type, difficulty, totalQuestions }) {
  const count = Math.min(Math.max(Number(totalQuestions) || 5, 1), 20);

  if (String(type).toLowerCase() === "hr") {
    const pool =
      difficulty === "Hard"
        ? [...HR_QUESTIONS.slice(8), ...HR_QUESTIONS.slice(0, 8)]
        : difficulty === "Medium"
          ? [...HR_QUESTIONS.slice(4), ...HR_QUESTIONS.slice(0, 4)]
          : HR_QUESTIONS;
    return shuffleArray(pool).slice(0, count);
  }

  const roleQuestions =
    ROLE_TECHNICAL_QUESTIONS[role] ||
    ROLE_TECHNICAL_QUESTIONS["Full Stack Developer"];

  // Prioritize role-specific pool, shuffled so each session feels fresh
  const primaryPool =
    difficulty === "Hard"
      ? shuffleArray(roleQuestions.slice(5)).concat(
        shuffleArray(roleQuestions.slice(0, 5))
      )
      : difficulty === "Medium"
        ? shuffleArray(roleQuestions.slice(2)).concat(
          shuffleArray(roleQuestions.slice(0, 2))
        )
        : shuffleArray(roleQuestions);

  const uniqueCombined = Array.from(
    new Set([...primaryPool, ...shuffleArray(GENERAL_TECHNICAL_QUESTIONS)])
  );

  return uniqueCombined.slice(0, count);
}

module.exports = { getQuestionsForSetup };
