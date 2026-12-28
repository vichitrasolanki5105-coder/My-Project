const { MCQ_BANK } = require("./mcqQuestions");
const { CODING_QUESTIONS } = require("./codingQuestions");

const PRACTICE_TOPICS = [
  // PROGRAMMING
  {
    id: "java",
    name: "Java",
    category: "Programming",
    description: "Core Java, JVM, Collections, Streams, multithreading, and OOP.",
    difficultyDistribution: { Easy: 35, Medium: 45, Hard: 20 },
  },
  {
    id: "python",
    name: "Python",
    category: "Programming",
    description: "Python internals, GIL, decorators, comprehensions, and data handling.",
    difficultyDistribution: { Easy: 35, Medium: 45, Hard: 20 },
  },
  {
    id: "cpp",
    name: "C++",
    category: "Programming",
    description: "Pointers, STL containers, memory management, templates, and RAII.",
    difficultyDistribution: { Easy: 30, Medium: 45, Hard: 25 },
  },
  {
    id: "javascript",
    name: "JavaScript",
    category: "Programming",
    description: "Event loop, closures, promises, async/await, and ES6+ mechanics.",
    difficultyDistribution: { Easy: 35, Medium: 45, Hard: 20 },
  },

  // CORE COMPUTER SCIENCE
  {
    id: "dsa",
    name: "Data Structures and Algorithms",
    category: "Core Computer Science",
    description: "Arrays, hashing, trees, graphs, sorting, DP, and complexity analysis.",
    difficultyDistribution: { Easy: 30, Medium: 45, Hard: 25 },
  },
  {
    id: "dbms",
    name: "DBMS",
    category: "Core Computer Science",
    description: "SQL joins, normalization, ACID transactions, indexing, and locking.",
    difficultyDistribution: { Easy: 30, Medium: 50, Hard: 20 },
  },
  {
    id: "os",
    name: "Operating Systems",
    category: "Core Computer Science",
    description: "Processes, threads, scheduling, deadlocks, paging, and virtual memory.",
    difficultyDistribution: { Easy: 30, Medium: 50, Hard: 20 },
  },
  {
    id: "cn",
    name: "Computer Networks",
    category: "Core Computer Science",
    description: "OSI/TCP-IP layers, HTTP/HTTPS, DNS, TLS, routing, and sockets.",
    difficultyDistribution: { Easy: 35, Medium: 45, Hard: 20 },
  },
  {
    id: "oop",
    name: "OOP Concepts",
    category: "Core Computer Science",
    description: "Encapsulation, inheritance, polymorphism, abstraction, and SOLID.",
    difficultyDistribution: { Easy: 40, Medium: 45, Hard: 15 },
  },
  {
    id: "se",
    name: "Software Engineering",
    category: "Core Computer Science",
    description: "SDLC, Agile, testing pyramids, design patterns, CI/CD, and code review.",
    difficultyDistribution: { Easy: 40, Medium: 45, Hard: 15 },
  },
  {
    id: "cf",
    name: "Computer Fundamentals",
    category: "Core Computer Science",
    description: "Binary logic, CPU architecture, caching, compilers, and memory hierarchy.",
    difficultyDistribution: { Easy: 45, Medium: 40, Hard: 15 },
  },

  // WEB DEVELOPMENT
  {
    id: "html",
    name: "HTML",
    category: "Web Development",
    description: "Semantic markup, forms, accessibility (ARIA), DOM, and SEO basics.",
    difficultyDistribution: { Easy: 50, Medium: 40, Hard: 10 },
  },
  {
    id: "css",
    name: "CSS",
    category: "Web Development",
    description: "Flexbox, Grid, specificity, responsive media queries, and animations.",
    difficultyDistribution: { Easy: 45, Medium: 40, Hard: 15 },
  },
  {
    id: "react",
    name: "React.js",
    category: "Web Development",
    description: "Hooks, reconciliation, state management, memoization, and rendering.",
    difficultyDistribution: { Easy: 30, Medium: 50, Hard: 20 },
  },
  {
    id: "nodejs",
    name: "Node.js",
    category: "Web Development",
    description: "Event-driven I/O, Express middleware, streams, REST APIs, and security.",
    difficultyDistribution: { Easy: 30, Medium: 50, Hard: 20 },
  },
  {
    id: "mongodb",
    name: "MongoDB",
    category: "Web Development",
    description: "Documents, aggregation pipelines, schema modeling, indexing, and Atlas.",
    difficultyDistribution: { Easy: 35, Medium: 45, Hard: 20 },
  },
];

function getTopicByNameOrId(input) {
  const clean = String(input || "").trim().toLowerCase();
  if (!clean) return null;
  return (
    PRACTICE_TOPICS.find(
      (t) => t.id === clean || t.name.toLowerCase() === clean
    ) || null
  );
}

function getFallbackPracticeMcqs({ topic, difficulty = "Mixed", count = 10 }) {
  const topicLower = String(topic || "").toLowerCase();
  const diffLower = String(difficulty || "Mixed").toLowerCase();

  const matchesTopic = (q) => {
    const hay = `${q.topic} ${q.question} ${(q.skills || []).join(" ")}`.toLowerCase();
    if (!topicLower || topicLower === "mixed" || topicLower === "personalized") {
      return true;
    }
    return hay.includes(topicLower.split(" ")[0]);
  };

  let pool = MCQ_BANK.filter(matchesTopic);
  if (diffLower !== "mixed") {
    const diffFiltered = pool.filter(
      (q) => String(q.difficulty || "").toLowerCase() === diffLower
    );
    if (diffFiltered.length > 0) pool = diffFiltered;
  }

  // Pad cleanly from curated MCQ bank if topic-specific pool is smaller than requested count
  if (pool.length < count) {
    const seen = new Set(pool.map((q) => q.id));
    for (const q of MCQ_BANK) {
      if (pool.length >= count) break;
      if (!seen.has(q.id)) {
        seen.add(q.id);
        pool.push(q);
      }
    }
  }

  return pool.slice(0, Math.min(count, pool.length)).map((q, idx) => ({
    index: idx,
    questionId: q.id,
    question: q.question,
    topic: topic || q.topic,
    difficulty: q.difficulty || (diffLower === "mixed" ? "Medium" : difficulty),
    options: Array.isArray(q.options) ? q.options.slice(0, 4) : [],
    correctIndex: q.correctIndex,
    explanation: q.explanation || "",
  }));
}

function getAvailablePracticeCounts() {
  return PRACTICE_TOPICS.map((topic) => {
    const token = topic.name.toLowerCase().split(" ")[0];
    const mcqMatches = MCQ_BANK.filter((q) =>
      `${q.topic} ${q.question} ${(q.skills || []).join(" ")}`
        .toLowerCase()
        .includes(token)
    ).length;
    const codingMatches = CODING_QUESTIONS.filter((q) =>
      `${q.title} ${q.topic} ${(q.skills || []).join(" ")} ${(q.roles || []).join(" ")}`
        .toLowerCase()
        .includes(token)
    ).length;

    return {
      ...topic,
      mcqCount: Math.max(mcqMatches, 1),
      codingCount: codingMatches,
      availableQuestions: Math.max(mcqMatches + codingMatches, 1),
      aiGeneratable: true,
    };
  });
}

module.exports = {
  PRACTICE_TOPICS,
  getTopicByNameOrId,
  getFallbackPracticeMcqs,
  getAvailablePracticeCounts,
};
