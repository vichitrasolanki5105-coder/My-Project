import { Check, Sparkles, ArrowRight } from "lucide-react";

const PLANS = [
  {
    name: "Starter",
    badge: "Free Forever",
    price: "$0",
    period: "/month",
    description: "Everything you need to start practicing AI interviews right away.",
    features: [
      "Role-based technical & HR questions",
      "Instant AI feedback summary",
      "Personal interview history",
      "Self-paced difficulty selection",
    ],
    ctaLabel: "Start Free",
    featured: false,
  },
  {
    name: "Pro Prep",
    badge: "Most Popular",
    price: "$19",
    period: "/month",
    description: "Designed for active job seekers targeting top engineering & product roles.",
    features: [
      "Unlimited AI mock interviews",
      "Deep answer scoring & strengths report",
      "Progress analytics & trend tracking",
      "Priority access to new role tracks",
    ],
    ctaLabel: "Get Started",
    featured: true,
  },
  {
    name: "Career Plus",
    badge: "For Teams",
    price: "$49",
    period: "/month",
    description: "Built for bootcamps, universities, and career coaching cohorts.",
    features: [
      "Everything in Pro Prep",
      "Custom role & competency rubrics",
      "Cohort readiness benchmarks",
      "Dedicated onboarding support",
    ],
    ctaLabel: "Create Account",
    featured: false,
  },
];

/**
 * Clean SaaS pricing section linked from the Navbar Pricing item.
 */
export default function PricingSection({ onSelectPlan }) {
  return (
    <section className="pricing-section reveal-section" id="pricing">
      <div className="section-container">
        <div className="section-heading">
          <span className="section-pill">SIMPLE PRICING</span>
          <h2>
            Invest in Your{" "}
            <span className="gradient-text">Next Offer</span>
          </h2>
          <p>
            Start practicing for free today and upgrade whenever you want
            deeper analytics and unlimited mock interview sessions.
          </p>
        </div>

        <div className="pricing-grid">
          {PLANS.map((plan) => (
            <article
              key={plan.name}
              className={`pricing-card ${plan.featured ? "pricing-card-featured" : ""}`}
            >
              <div className="pricing-card-header">
                <span className="pricing-name">{plan.name}</span>
                <span
                  className={`pricing-badge ${plan.featured ? "pricing-badge-accent" : ""}`}
                >
                  {plan.featured && <Sparkles size={12} />}
                  {plan.badge}
                </span>
              </div>

              <div className="pricing-price-row">
                <span className="pricing-price">{plan.price}</span>
                <span className="pricing-period">{plan.period}</span>
              </div>

              <p className="pricing-desc">{plan.description}</p>

              <ul className="pricing-features">
                {plan.features.map((item) => (
                  <li key={item}>
                    <Check size={16} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                className={plan.featured ? "primary-btn pricing-btn" : "secondary-btn pricing-btn"}
                onClick={onSelectPlan}
              >
                <span>{plan.ctaLabel}</span>
                <ArrowRight size={16} />
              </button>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
