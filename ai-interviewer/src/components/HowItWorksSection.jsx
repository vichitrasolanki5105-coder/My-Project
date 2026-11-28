import { BriefcaseBusiness, Play, Award, ArrowRight } from "lucide-react";

const STEPS = [
  {
    number: "01",
    icon: BriefcaseBusiness,
    title: "Choose Your Role",
    description:
      "Select your target job role, interview format (Technical or HR), and preferred difficulty level to customize your session.",
  },
  {
    number: "02",
    icon: Play,
    title: "Start Your Interview",
    description:
      "Answer curated AI-generated interview questions in a focused, distraction-free mock interview environment.",
  },
  {
    number: "03",
    icon: Award,
    title: "Get AI Feedback",
    description:
      "Review instant performance scoring, pinpoint areas to improve, and save your progress directly to your dashboard.",
  },
];

/**
 * Connected 3-step timeline explaining the end-to-end interview workflow.
 */
export default function HowItWorksSection({ onGetStarted }) {
  return (
    <section className="how-section reveal-section" id="how-it-works">
      <div className="section-container">
        <div className="section-heading">
          <span className="section-pill">HOW IT WORKS</span>
          <h2>
            From Setup to Confidence in{" "}
            <span className="gradient-text">Three Simple Steps</span>
          </h2>
          <p>
            Go from preparation to peak interview performance with a streamlined
            workflow designed for measurable growth.
          </p>
        </div>

        <div className="timeline-wrapper">
          <div className="timeline-connector" aria-hidden="true" />

          <div className="steps-grid">
            {STEPS.map((step, idx) => {
              const Icon = step.icon;
              return (
                <article
                  key={step.number}
                  className="step-card"
                  style={{ "--stagger-index": idx }}
                >
                  <div className="step-header">
                    <div className="step-icon-badge">
                      <Icon size={24} />
                    </div>
                    <span className="step-number">{step.number}</span>
                  </div>

                  <h3>{step.title}</h3>
                  <p>{step.description}</p>

                  {idx < STEPS.length - 1 && (
                    <div className="step-arrow-indicator" aria-hidden="true">
                      <ArrowRight size={16} />
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>

        <div className="how-cta-row">
          <button
            type="button"
            className="primary-btn"
            onClick={onGetStarted}
          >
            <span>Start Your First Session</span>
            <ArrowRight size={18} />
          </button>
        </div>
      </div>
    </section>
  );
}
