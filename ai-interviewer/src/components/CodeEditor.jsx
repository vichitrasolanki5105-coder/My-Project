import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, Maximize2, Minimize2, RotateCcw } from "lucide-react";
import { Compartment, EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import {
  createCodeEditorExtensions,
  getLanguageExtension,
} from "../utils/codeEditorExtensions";
import "./CodeEditor.css";

const LANGUAGE_META = {
  javascript: { label: "JavaScript", runtime: "Node.js", fileName: "solution.js" },
  python: { label: "Python 3", runtime: "Python", fileName: "solution.py" },
  java: { label: "Java", runtime: "OpenJDK", fileName: "Main.java" },
  cpp: { label: "C++17", runtime: "GCC", fileName: "main.cpp" },
};

export default function CodeEditor({
  value = "",
  onChange,
  language = "javascript",
  disabled = false,
  onReset,
}) {
  const editorHostRef = useRef(null);
  const viewRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const languageCompartmentRef = useRef(new Compartment());
  const editableCompartmentRef = useRef(new Compartment());

  const [copied, setCopied] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const normalizedValue = useMemo(
    () => String(value ?? "").replace(/\r\n?/g, "\n"),
    [value]
  );

  // Initialize CodeMirror 6 instance once on mount
  useEffect(() => {
    if (!editorHostRef.current) return undefined;

    const languageCompartment = languageCompartmentRef.current;
    const editableCompartment = editableCompartmentRef.current;

    const state = EditorState.create({
      doc: normalizedValue,
      extensions: createCodeEditorExtensions({
        language,
        disabled,
        languageCompartment,
        editableCompartment,
        onDocChanged: (nextDoc) => {
          onChangeRef.current?.(nextDoc);
        },
      }),
    });

    const view = new EditorView({
      state,
      parent: editorHostRef.current,
    });

    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Initial mount creates EditorView; dynamic props are synced in separate effects below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reconfigure language syntax highlighting, brackets, and indent unit on language change
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: languageCompartmentRef.current.reconfigure(
        getLanguageExtension(language)
      ),
    });
  }, [language]);

  // Reconfigure editable/readOnly state when paused or saving
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: editableCompartmentRef.current.reconfigure([
        EditorView.editable.of(!disabled),
        EditorState.readOnly.of(disabled),
      ]),
    });
  }, [disabled]);

  // Sync external value changes (question switch, language template switch, reset)
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const currentDoc = view.state.doc.toString();
    if (currentDoc !== normalizedValue) {
      view.dispatch({
        changes: {
          from: 0,
          to: currentDoc.length,
          insert: normalizedValue,
        },
      });
    }
  }, [normalizedValue]);

  // Allow Escape key to exit fullscreen IDE mode
  useEffect(() => {
    if (!isFullscreen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsFullscreen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFullscreen]);

  const handleCopyCode = async () => {
    if (!normalizedValue) return;
    try {
      await navigator.clipboard.writeText(normalizedValue);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const lineCount = useMemo(
    () => Math.max(1, normalizedValue.split("\n").length),
    [normalizedValue]
  );

  const langMeta = LANGUAGE_META[language] || {
    label: language,
    runtime: "Runtime",
    fileName: "solution.txt",
  };

  return (
    <div
      className={`code-editor-shell${isFullscreen ? " is-fullscreen" : ""}`}
      role="region"
      aria-label="IDE Code Editor"
    >
      <div className="code-editor-toolbar">
        <div className="code-editor-title-group">
          <div className="code-editor-dots" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>

          <span className="code-editor-file-tab">{langMeta.fileName}</span>

          <span className="code-editor-lang-pill">
            {langMeta.label} • {langMeta.runtime}
          </span>
        </div>

        <div className="code-editor-controls">
          <button
            type="button"
            className="code-tool-btn"
            onClick={handleCopyCode}
            title="Copy code to clipboard"
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            <span>{copied ? "Copied" : "Copy Code"}</span>
          </button>

          {onReset && (
            <button
              type="button"
              className="code-tool-btn"
              disabled={disabled}
              onClick={onReset}
              title="Reset editor to starter template"
            >
              <RotateCcw size={13} />
              <span>Reset Code</span>
            </button>
          )}

          <button
            type="button"
            className="code-tool-btn"
            onClick={() => setIsFullscreen((prev) => !prev)}
            aria-pressed={isFullscreen}
            title={isFullscreen ? "Exit Fullscreen (Esc)" : "Fullscreen Editor"}
          >
            {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            <span>{isFullscreen ? "Exit Fullscreen" : "Fullscreen"}</span>
          </button>
        </div>
      </div>

      <div
        ref={editorHostRef}
        className={`code-editor-codemirror${disabled ? " is-disabled" : ""}`}
        aria-label="Code editor"
      />

      <div className="code-editor-footer">
        <span>
          UTF-8 • Auto-Close Brackets &amp; Quotes • Tab / Enter Auto-Indent
        </span>
        <span>
          {lineCount} {lineCount === 1 ? "line" : "lines"}
        </span>
      </div>
    </div>
  );
}
