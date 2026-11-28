import { Brain, MessageSquareText, TrendingUp, Check } from "lucide-react";

const FEATURES = [
  {
    id: "ai-questions",
    icon: Brain,
    tag: "Adaptive Engine",
    title: "AI Generated Questions",
    description:
      "Practice tailored technical, system design, and behavioral HR questions dynamically shaped around your target role and experience level.",
    highlights: [
      "Role-specific technical & HR prompts",
      "Easy, Medium & Hard difficulty modes",
    ],
  },
  {
    id: "smart-feedback",
    icon: MessageSquareText,
    tag: "Instant Analysis",
    title: "Smart Feedback",
    description:
      "Receive structured, actionable feedback on every response—highlighting your strongest points, clarity gaps, and ways to sharpen your delivery.",
    highlights: [
      "Strengths & improvement breakdown",
      "Real-time score evaluation",
    ],
  },
  {
    id: "track-progress",
    icon: TrendingUp,
    tag: "Performance Growth",
    title: "Track Progress",
    description:
      "Monitor your readiness over time with saved interview history, score comparisons, and detailed session logs inside your personal dashboard.",
    highlights: [
      "Full attempt history & score trends",
      "Organized preparation milestones",
    ],
  },
];

/**
 * Three-column features showcase with glassmorphism cards and purple accents.
 */
export default function FeaturesSection() {
  return (
    <section className="features-section reveal-section" id="features">
      <div className="section-container">
        <div className="section-heading">
          <span className="section-pill">CORE CAPABILITIES</span>
          <h2>
            Everything You Need to{" "}
            <span className="gradient-text">Ace Every Interview</span>
          </h2>
          <p>
            Train with an intelligent AI interview system built to sharpen your
            answers, eliminate hesitation, and accelerate career readiness.
          </p>
        </div>

        <div className="features-grid">
          {FEATURES.map((feature, idx) => {
            const Icon = feature.icon;
            return (
              <article
                key={feature.id}
                className="feature-card"
                style={{ "--stagger-index": idx }}
              >
                <div className="feature-card-glow" aria-hidden="true" />
                <div className="feature-card-top">
                  <div className="feature-icon-wrap">
                    <Icon size={26} />
                  </div>
                  <span className="feature-tag">{feature.tag}</span>
                </div>

                <h3>{feature.title}</h3>
                <p>{feature.description}</p>

                <ul className="feature-highlights">
                  {feature.highlights.map((point) => (
                    <li key={point}>
                      <Check size={15} />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
