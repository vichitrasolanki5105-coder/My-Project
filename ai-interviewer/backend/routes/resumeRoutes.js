const crypto = require("crypto");
const express = require("express");
const mongoose = require("mongoose");
const multer = require("multer");
const pdf = require("pdf-parse");
try {
  // Ensure serverless bundlers trace pdf-parse's dynamically loaded PDF.js worker module
  require.resolve("pdf-parse/lib/pdf.js/v1.10.100/build/pdf.js");
} catch {
  // Non-fatal fallback
}
const { protect } = require("../middleware/authMiddleware");

const {
  generateResumeQuestions,
} = require("../services/aiService");

const router = express.Router();

// Resume Schema
const resumeSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    uploadId: {
      type: String,
    },
    fileName: {
      type: String,
      required: true,
    },
    extractedText: {
      type: String,
      required: true,
    },
    skills: [String],
    education: [String],
    projects: [String],
    experience: [String],
  },
  { timestamps: true }
);

const Resume =
  mongoose.models.Resume || mongoose.model("Resume", resumeSchema);

// Multer Storage
const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (req, file, callback) => {
    if (
      file.mimetype !== "application/pdf" ||
      !file.originalname.toLowerCase().endsWith(".pdf")
    ) {
      return callback(new Error("Only PDF files are allowed."));
    }

    callback(null, true);
  },
});

// Skills List
const skillKeywords = [
  "JavaScript",
  "TypeScript",
  "Python",
  "Java",
  "C++",
  "C#",
  "Go",
  "Rust",
  "C",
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
  "Artificial Intelligence",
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
  "Git",
  "GitHub",
  "AWS",
  "Communication",
];

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function hasSkillKeyword(text, skill) {
  const escaped = escapeRegex(skill.toLowerCase());
  const pattern = new RegExp(`(^|[^a-z0-9_+#.])${escaped}($|[^a-z0-9_+#.])`, "i");
  return pattern.test(text);
}

// Extract Resume Sections
function extractSection(text, headings) {
  const lines = text.split(/\r?\n/);
  const results = [];
  let collecting = false;
  const headingPattern = headings.map((h) => h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const startRegex = new RegExp(`^(?:${headingPattern})\\s*(?:[:\\-–]\\s*(.*))?$`, "i");

  for (const line of lines) {
    const cleanLine = line.trim();

    if (!cleanLine) continue;

    const match = cleanLine.match(startRegex);
    if (match) {
      collecting = true;
      if (match[1] && match[1].trim()) {
        results.push(match[1].trim());
      }
      continue;
    }

    if (collecting) {
      const looksLikeNextHeading =
        /^(skills|technical skills|education|academic qualification|educational qualification|projects|academic projects|personal projects|experience|work experience|internship|professional experience|certifications|achievements|summary|objective)\s*[:\-–]?\s*/i.test(
          cleanLine
        ) && cleanLine.length < 45;

      if (looksLikeNextHeading) {
        collecting = false;
        continue;
      }

      results.push(cleanLine);
    }
  }

  return results;
}

// Analyze Resume
function analyzeResume(text) {
  const lowerText = String(text || "").toLowerCase();

  const skills = skillKeywords.filter((skill) =>
    hasSkillKeyword(lowerText, skill)
  );

  const education = extractSection(text, [
    "education",
    "academic qualification",
    "educational qualification",
  ]);

  const projects = extractSection(text, [
    "projects",
    "academic projects",
    "personal projects",
  ]);

  const experience = extractSection(text, [
    "experience",
    "work experience",
    "internship",
    "professional experience",
  ]);

  return {
    skills,
    education,
    projects,
    experience,
  };
}

// POST /api/resume/upload
// Upload and analyze PDF Resume
router.post("/upload", protect, upload.single("resume"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        message: "Please upload a PDF resume.",
      });
    }

    const pdfSignature = req.file.buffer
      .subarray(0, 5)
      .toString("ascii");

    if (pdfSignature !== "%PDF-") {
      return res.status(400).json({
        message: "Invalid PDF file.",
      });
    }

    let parsedPDF;
    try {
      // Unpooled Buffer guarantees byteOffset === 0 for pdf-parse/pdfjs-dist
      const pdfBuffer = Buffer.allocUnsafeSlow(req.file.buffer.length);
      req.file.buffer.copy(pdfBuffer);
      parsedPDF = await pdf(pdfBuffer);
    } catch (parseErr) {
      console.error("PDF Parse Error:", parseErr?.message || parseErr);
      return res.status(400).json({
        message: "Unable to parse this PDF file. Please upload a valid, unencrypted PDF.",
      });
    }

    const extractedText = String(parsedPDF.text || "").trim();

    if (extractedText.length < 30) {
      return res.status(400).json({
        message:
          "Could not extract enough text from this PDF. Please upload a text-based PDF.",
      });
    }

    const analysis = analyzeResume(extractedText);
    const uploadId = crypto.randomUUID();

    const resume = await Resume.findOneAndUpdate(
      { user: req.user._id },
      {
        user: req.user._id,
        uploadId,
        fileName: req.file.originalname,
        extractedText,
        ...analysis,
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    );

    return res.status(200).json({
      message: "Resume uploaded and analyzed successfully.",
      resume: {
        id: resume._id,
        uploadId: resume.uploadId,
        fileName: resume.fileName,
        skills: resume.skills,
        education: resume.education,
        projects: resume.projects,
        experience: resume.experience,
        uploadedAt: resume.updatedAt || resume.createdAt,
      },
    });
  } catch (error) {
    console.error("Resume Upload Error:", error);

    return res.status(500).json({
      message: error.message || "Failed to upload resume.",
    });
  }
});

// POST /api/resume/questions
// Generate personalized interview questions using uploaded resume
router.post("/questions", protect, async (req, res) => {
  try {
    const {
      role,
      type,
      difficulty,
      totalQuestions,
      resumeId,
      uploadId,
    } = req.body || {};

    if (!role || !type || !difficulty) {
      return res.status(400).json({
        message: "Role, interview type and difficulty are required.",
      });
    }

    // Find logged-in user's resume
    const resume = await Resume.findOne({
      user: req.user._id,
    });

    if (!resume) {
      return res.status(404).json({
        message: "Please upload your resume before generating questions.",
      });
    }

    if (
      (resumeId && String(resume._id) !== String(resumeId)) ||
      (uploadId && String(resume.uploadId || "") !== String(uploadId))
    ) {
      return res.status(409).json({
        message:
          "Please upload a new PDF resume for this interview before generating questions.",
      });
    }

    // Generate questions using AI
    const questions = await generateResumeQuestions({
      role: String(role).trim(),
      type: String(type).trim(),
      difficulty: String(difficulty).trim(),
      totalQuestions: Math.min(
        Math.max(Number(totalQuestions) || 5, 1),
        20
      ),
      resumeText: resume.extractedText,
    });

    return res.status(200).json({
      message: "Resume-based questions generated successfully.",
      config: {
        role,
        type,
        difficulty,
        totalQuestions: questions.length,
      },
      resumeAnalysis: {
        skills: resume.skills,
        education: resume.education,
        projects: resume.projects,
        experience: resume.experience,
      },
      questions,
    });
  } catch (error) {
    console.error("Resume Questions Error:", error);

    return res.status(500).json({
      message: error.message || "Failed to generate resume-based questions.",
    });
  }
});

// GET /api/resume
// Get logged-in user's resume
router.get("/", protect, async (req, res) => {
  try {
    const resume = await Resume.findOne({
      user: req.user._id,
    }).select("-extractedText");

    if (!resume) {
      return res.status(404).json({
        message: "No resume uploaded yet.",
      });
    }

    return res.json({ resume });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to fetch resume.",
    });
  }
});

// DELETE /api/resume
// Delete logged-in user's resume
router.delete("/", protect, async (req, res) => {
  try {
    const deleted = await Resume.findOneAndDelete({
      user: req.user._id,
    });

    if (!deleted) {
      return res.status(404).json({
        message: "No resume found.",
      });
    }

    return res.json({
      message: "Resume deleted successfully.",
    });
  } catch (error) {
    return res.status(500).json({
      message: error.message || "Failed to delete resume.",
    });
  }
});

// Multer and PDF Errors
router.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    return res.status(400).json({
      message:
        error.code === "LIMIT_FILE_SIZE"
          ? "Resume size must not exceed 5 MB."
          : error.message,
    });
  }

  if (error) {
    return res.status(400).json({
      message: error.message || "Resume upload failed.",
    });
  }

  next();
});

module.exports = router;