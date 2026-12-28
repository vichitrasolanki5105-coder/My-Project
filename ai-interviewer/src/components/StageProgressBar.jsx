import { ArrowRight, CheckCircle2, Code2, ListChecks, Mic } from "lucide-react";
import "./AssessmentStageWorkspace.css";

const STAGES = [
  { id: "mcq", number: "1", label: "1. MCQ", icon: ListChecks },
  { id: "coding", number: "2", label: "2. Coding", icon: Code2 },
  {
    id: "voice_written",
    number: "3",
    label: "3. Voice & Written",
    icon: Mic,
  },
];

export default function StageProgressBar({
  currentStage = "mcq",
  mcqLocked = false,
  codingLocked = false,
  voiceLocked = false,
}) {
  const completionMap = {
    mcq: Boolean(mcqLocked),
    coding: Boolean(codingLocked),
    voice_written: Boolean(voiceLocked),
  };

  return (
    <div
      className="stage-progress-bar"
      role="navigation"
      aria-label="Assessment Stages"
    >
      {STAGES.map((stage, idx) => {
        const Icon = stage.icon;
        const isCompleted = completionMap[stage.id];
        const isActive = currentStage === stage.id && !isCompleted;

        const statusClass = isCompleted
          ? "is-completed"
          : isActive
          ? "is-active"
          : "is-upcoming";

        return (
          <div className="stage-step-item" key={stage.id}>
            <div className={`stage-pill ${statusClass}`}>
              <span className="stage-pill-icon" aria-hidden="true">
                {isCompleted ? <CheckCircle2 size={15} /> : <Icon size={15} />}
              </span>
              <span className="stage-pill-label">{stage.label}</span>
              <span className="stage-pill-state">
                {isCompleted ? "Completed" : isActive ? "Active" : "Locked"}
              </span>
            </div>

            {idx < STAGES.length - 1 && (
              <ArrowRight
                size={16}
                className={`stage-connector ${
                  isCompleted ? "is-completed" : ""
                }`}
                aria-hidden="true"
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
