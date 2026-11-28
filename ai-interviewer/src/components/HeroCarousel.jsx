import { useState, useEffect, useRef, useCallback } from "react";
import {
  Sparkles,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Brain,
  BarChart3,
  TrendingUp,
  Bot,
} from "lucide-react";

import slideRobot from "../assets/slide-robot.jpg";
import slideBrain from "../assets/slide-brain.jpg";
import slideFeedback from "../assets/slide-feedback.jpg";
import slideProgress from "../assets/slide-progress.jpg";

const AUTOPLAY_INTERVAL_MS = 5000;

const SLIDES = [
  {
    id: "ai-preparation",
    badge: "AI-Powered Interview Preparation",
    badgeIcon: Bot,
    headingMain: "Practice Interviews.",
    headingAccent: "Get Hired.",
    description:
      "Practice real interview questions and prepare for your dream job with your personal AI interview assistant.",
    image: slideRobot,
    imageAlt: "Modern 3D AI robot assistant with glowing purple visor",
    floatingTag: "24/7 AI Mock Coach",
    floatingMetric: "Real-Time Practice",
    primaryCta: { label: "Start Practicing", action: "signup" },
    secondaryCta: { label: "How It Works", target: "#how-it-works" },
  },
  {
    id: "smart-questions",
    badge: "Smart Question Generation",
    badgeIcon: Brain,
    headingMain: "Every Interview.",
    headingAccent: "A New Challenge.",
    description:
      "Practice role-based technical and HR interview questions to improve your preparation.",
    image: slideBrain,
    imageAlt: "Glowing purple AI neural brain generating structured interview questions",
    floatingTag: "Adaptive Role Engine",
    floatingMetric: "Tech & HR Tracks",
    primaryCta: { label: "Explore Questions", action: "signup" },
    secondaryCta: { label: "View Features", target: "#features" },
  },
  {
    id: "instant-feedback",
    badge: "Instant AI Feedback",
    badgeIcon: BarChart3,
    headingMain: "Improve Every",
    headingAccent: "Answer.",
    description:
      "Get detailed feedback, identify your strengths, and discover areas where you can improve.",
    image: slideFeedback,
    imageAlt: "AI analytics dashboard displaying interview score and speech feedback",
    floatingTag: "Smart Evaluation",
    floatingMetric: "92% Clarity Score",
    primaryCta: { label: "Try AI Feedback", action: "signup" },
    secondaryCta: { label: "Open Dashboard", action: "dashboard" },
  },
  {
    id: "track-progress",
    badge: "Track Your Progress",
    badgeIcon: TrendingUp,
    headingMain: "Your Progress.",
    headingAccent: "Your Success.",
    description:
      "Track interview scores, review previous attempts, and monitor your improvement.",
    image: slideProgress,
    imageAlt: "Modern analytics dashboard with upward interview progress charts",
    floatingTag: "Growth Analytics",
    floatingMetric: "+34% Score Lift",
    primaryCta: { label: "Open Dashboard", action: "dashboard" },
    secondaryCta: { label: "Get Started Free", action: "signup" },
  },
];

/**
 * Full-width 4-slide hero carousel supporting autoplay, hover pause/resume,
 * manual arrow & dot controls, swipe gestures, and reduced-motion preferences.
 */
export default function HeroCarousel({ onOpenSignup, onOpenDashboard }) {
  const [activeSlide, setActiveSlide] = useState(0);
  const [direction, setDirection] = useState("next");
  const [isPaused, setIsPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() => {
    if (typeof window === "undefined" || !window.matchMedia) return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  const touchStartX = useRef(null);
  const touchStartY = useRef(null);
  const touchDeltaX = useRef(0);
  const touchDeltaY = useRef(0);
  const remainingMsRef = useRef(AUTOPLAY_INTERVAL_MS);
  const slideStartedAtRef = useRef(0);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handleMediaChange = (event) => {
      setPrefersReducedMotion(event.matches);
    };

    mediaQuery.addEventListener("change", handleMediaChange);
    return () => mediaQuery.removeEventListener("change", handleMediaChange);
  }, []);

  const goToSlide = useCallback((index, dir = "next") => {
    remainingMsRef.current = AUTOPLAY_INTERVAL_MS;
    setDirection(dir);
    setActiveSlide(((index % SLIDES.length) + SLIDES.length) % SLIDES.length);
  }, []);

  const handleNext = useCallback(() => {
    goToSlide(activeSlide + 1, "next");
  }, [activeSlide, goToSlide]);

  const handlePrev = useCallback(() => {
    goToSlide(activeSlide - 1, "prev");
  }, [activeSlide, goToSlide]);

  // Synchronized autoplay: pauses on hover, resumes cleanly, and resets on manual navigation
  useEffect(() => {
    if (isPaused || prefersReducedMotion) return undefined;

    slideStartedAtRef.current = Date.now();
    const waitMs = Math.max(200, remainingMsRef.current);

    const timer = window.setTimeout(() => {
      remainingMsRef.current = AUTOPLAY_INTERVAL_MS;
      setDirection("next");
      setActiveSlide((prev) => (prev + 1) % SLIDES.length);
    }, waitMs);

    return () => {
      window.clearTimeout(timer);
      const elapsed = Date.now() - slideStartedAtRef.current;
      remainingMsRef.current = Math.max(0, remainingMsRef.current - elapsed);
    };
  }, [activeSlide, isPaused, prefersReducedMotion]);

  const handleCtaClick = (cta) => {
    if (cta.action === "signup") {
      onOpenSignup();
      return;
    }
    if (cta.action === "dashboard") {
      onOpenDashboard();
      return;
    }
    if (cta.target) {
      document.querySelector(cta.target)?.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
      });
    }
  };

  const handleTouchStart = (e) => {
    const touch = e.touches[0];
    touchStartX.current = touch.clientX;
    touchStartY.current = touch.clientY;
    touchDeltaX.current = 0;
    touchDeltaY.current = 0;
  };

  const handleTouchMove = (e) => {
    if (touchStartX.current === null || touchStartY.current === null) return;
    const touch = e.touches[0];
    touchDeltaX.current = touch.clientX - touchStartX.current;
    touchDeltaY.current = touch.clientY - touchStartY.current;
  };

  const handleTouchEnd = () => {
    const swipeThreshold = 45;
    if (
      Math.abs(touchDeltaX.current) >= swipeThreshold &&
      Math.abs(touchDeltaX.current) > Math.abs(touchDeltaY.current)
    ) {
      if (touchDeltaX.current < 0) {
        handleNext();
      } else {
        handlePrev();
      }
    }

    touchStartX.current = null;
    touchStartY.current = null;
    touchDeltaX.current = 0;
    touchDeltaY.current = 0;
  };

  return (
    <section
      id="home"
      className="hero-carousel"
      aria-roledescription="carousel"
      aria-label="AI Interviewer Highlights"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      <div className="hero-ambient-bg" aria-hidden="true">
        <div className="hero-orb hero-orb-left" />
        <div className="hero-orb hero-orb-right" />
        <div className="hero-grid-overlay" />
      </div>

      <div className="hero-inner">
        <div className={`hero-slides-stage dir-${direction}`}>
          {SLIDES.map((slide, index) => {
            const isActive = index === activeSlide;
            const BadgeIcon = slide.badgeIcon;

            return (
              <div
                key={slide.id}
                className={`hero-slide-item ${isActive ? "is-active" : "is-inactive"}`}
                aria-hidden={!isActive}
              >
                <div className="hero-text-col">
                  <div className="hero-badge">
                    <Sparkles size={14} />
                    <span>{slide.badge}</span>
                  </div>

                  <h1 className="hero-heading">
                    {slide.headingMain}{" "}
                    <span className="gradient-text">{slide.headingAccent}</span>
                  </h1>

                  <p className="hero-description">{slide.description}</p>

                  <div className="hero-cta-group">
                    <button
                      type="button"
                      className="primary-btn"
                      tabIndex={isActive ? 0 : -1}
                      onClick={() => handleCtaClick(slide.primaryCta)}
                    >
                      <span>{slide.primaryCta.label}</span>
                      <ArrowRight size={18} />
                    </button>

                    <button
                      type="button"
                      className="secondary-btn"
                      tabIndex={isActive ? 0 : -1}
                      onClick={() => handleCtaClick(slide.secondaryCta)}
                    >
                      <span>{slide.secondaryCta.label}</span>
                    </button>
                  </div>

                  <div className="hero-metrics-strip">
                    <div className="hero-metric">
                      <strong>4 Modes</strong>
                      <span>Technical &amp; HR</span>
                    </div>
                    <div className="hero-metric-divider" aria-hidden="true" />
                    <div className="hero-metric">
                      <strong>Instant</strong>
                      <span>AI Answer Scoring</span>
                    </div>
                    <div className="hero-metric-divider" aria-hidden="true" />
                    <div className="hero-metric">
                      <strong>24/7</strong>
                      <span>Self-Paced Prep</span>
                    </div>
                  </div>
                </div>

                <div className="hero-visual-col">
                  <div className="hero-image-frame">
                    <div className="hero-image-glow" aria-hidden="true" />
                    <img
                      src={slide.image}
                      alt={slide.imageAlt}
                      className="hero-slide-img"
                      loading={index === 0 ? "eager" : "lazy"}
                    />

                    <div className="hero-floating-chip hero-chip-top">
                      <BadgeIcon size={15} />
                      <span>{slide.floatingTag}</span>
                    </div>

                    <div className="hero-floating-chip hero-chip-bottom">
                      <span className="chip-pulse-dot" aria-hidden="true" />
                      <span>{slide.floatingMetric}</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="hero-controls-bar">
          <div className="hero-slide-counter" aria-live="polite">
            <span className="counter-current">
              0{activeSlide + 1}
            </span>
            <span className="counter-sep">/</span>
            <span className="counter-total">0{SLIDES.length}</span>
            <span className="counter-title">{SLIDES[activeSlide].badge}</span>
          </div>

          <div
            className="hero-dots"
            role="tablist"
            aria-label="Choose hero slide"
          >
            {SLIDES.map((slide, index) => {
              const isSelected = index === activeSlide;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  aria-label={`Go to slide ${index + 1}: ${slide.badge}`}
                  className={`hero-dot ${isSelected ? "is-active" : ""}`}
                  onClick={() =>
                    goToSlide(index, index >= activeSlide ? "next" : "prev")
                  }
                >
                  {isSelected && !prefersReducedMotion && (
                    <span
                      key={activeSlide}
                      className={`hero-dot-progress ${isPaused ? "is-paused" : ""}`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="hero-arrows">
            <button
              type="button"
              className="hero-arrow-btn"
              aria-label="Previous slide"
              onClick={handlePrev}
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              className="hero-arrow-btn"
              aria-label="Next slide"
              onClick={handleNext}
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
