import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Maximize2,
  Minimize2,
  Palette,
  Play,
  RotateCcw,
  Settings,
} from "lucide-react";
import { Compartment, EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { indentUnit } from "@codemirror/language";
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

const EDITOR_THEMES = [
  { id: "vscode", label: "VS Code Dark" },
  { id: "navy", label: "Dark Navy" },
  { id: "obsidian", label: "Deep Obsidian" },
];

export default function CodeEditor({
  value = "",
  onChange,
  language = "javascript",
  onLanguageChange,
  disabled = false,
  running = false,
  runningAction = null,
  isSubmittedLocked = false,
  onReset,
  onRun,
  onSubmit,
  submitPlacement = "bottom",
}) {
  const editorHostRef = useRef(null);
  const viewRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const languageCompartmentRef = useRef(new Compartment());
  const editableCompartmentRef = useRef(new Compartment());
  const indentCompartmentRef = useRef(new Compartment());

  const [copied, setCopied] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [editorTheme, setEditorTheme] = useState("vscode");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [fontSize, setFontSize] = useState(14);
  const [tabSpaces, setTabSpaces] = useState(
    language === "javascript" ? 2 : 4
  );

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
    const indentCompartment = indentCompartmentRef.current;

    const state = EditorState.create({
      doc: normalizedValue,
      extensions: [
        ...createCodeEditorExtensions({
          language,
          disabled,
          languageCompartment,
          editableCompartment,
          onDocChanged: (nextDoc) => {
            onChangeRef.current?.(nextDoc);
          },
        }),
        indentCompartment.of([
          indentUnit.of(" ".repeat(tabSpaces)),
          EditorState.tabSize.of(tabSpaces),
        ]),
      ],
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

  // Reconfigure language syntax highlighting & brackets when language switches
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: languageCompartmentRef.current.reconfigure(
        getLanguageExtension(language)
      ),
    });
  }, [language]);

  // Reconfigure indentation size from Settings popover
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch({
      effects: indentCompartmentRef.current.reconfigure([
        indentUnit.of(" ".repeat(tabSpaces)),
        EditorState.tabSize.of(tabSpaces),
      ]),
    });
  }, [tabSpaces]);

  // Reconfigure editable/readOnly state when paused, locked, or saving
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

  // Allow Escape key to close settings / exit fullscreen IDE mode
  useEffect(() => {
    if (!isFullscreen && !settingsOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        if (settingsOpen) setSettingsOpen(false);
        else if (isFullscreen) setIsFullscreen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFullscreen, settingsOpen]);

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
      className={`code-editor-shell theme-${editorTheme}${
        isFullscreen ? " is-fullscreen" : ""
      }`}
      style={{ "--cm-font-size": `${fontSize}px` }}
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

          {onLanguageChange ? (
            <select
              className="code-editor-lang-select"
              aria-label="Programming language"
              value={language}
              disabled={disabled || running}
              onChange={(e) => onLanguageChange(e.target.value)}
            >
              <option value="javascript">JavaScript (Node.js)</option>
              <option value="python">Python 3</option>
              <option value="java">Java (OpenJDK)</option>
              <option value="cpp">C++17 (GCC)</option>
            </select>
          ) : (
            <span className="code-editor-lang-pill">
              {langMeta.label} • {langMeta.runtime}
            </span>
          )}
        </div>

        <div className="code-editor-controls">
          <label className="code-theme-select-wrap" title="Select dark theme">
            <Palette size={13} />
            <select
              aria-label="Editor dark theme"
              className="code-theme-select"
              value={editorTheme}
              onChange={(e) => setEditorTheme(e.target.value)}
            >
              {EDITOR_THEMES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            className="code-tool-btn"
            onClick={handleCopyCode}
            title="Copy code to clipboard"
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            <span>{copied ? "Copied" : "Copy"}</span>
          </button>

          {onReset && (
            <button
              type="button"
              className="code-tool-btn"
              disabled={disabled || running}
              onClick={onReset}
              title="Reset editor to starter template"
            >
              <RotateCcw size={13} />
              <span>Reset</span>
            </button>
          )}

          <div className="code-settings-anchor">
            <button
              type="button"
              className={`code-tool-btn ${settingsOpen ? "is-active" : ""}`}
              onClick={() => setSettingsOpen((prev) => !prev)}
              aria-expanded={settingsOpen}
              title="Editor settings"
            >
              <Settings size={13} />
              <span>Settings</span>
            </button>

            {settingsOpen && (
              <div className="code-settings-popover" role="dialog" aria-label="Editor settings">
                <div className="code-setting-row">
                  <span>Font Size</span>
                  <div className="code-setting-pills">
                    {[13, 14, 15, 16].map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        className={fontSize === sz ? "active" : ""}
                        onClick={() => setFontSize(sz)}
                      >
                        {sz}px
                      </button>
                    ))}
                  </div>
                </div>

                <div className="code-setting-row">
                  <span>Tab Indent</span>
                  <div className="code-setting-pills">
                    {[2, 4].map((spaces) => (
                      <button
                        key={spaces}
                        type="button"
                        className={tabSpaces === spaces ? "active" : ""}
                        onClick={() => setTabSpaces(spaces)}
                      >
                        {spaces} spaces
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            className="code-tool-btn"
            onClick={() => setIsFullscreen((prev) => !prev)}
            aria-pressed={isFullscreen}
            title={isFullscreen ? "Exit Fullscreen (Esc)" : "Fullscreen Editor"}
          >
            {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            <span>{isFullscreen ? "Exit" : "Fullscreen"}</span>
          </button>

          {onSubmit && submitPlacement === "top" && (
            <button
              type="button"
              className="code-editor-submit-btn"
              disabled={disabled || running || isSubmittedLocked}
              onClick={onSubmit}
            >
              {running && runningAction === "submit" ? (
                <Loader2 size={14} className="coding-btn-spin" />
              ) : (
                <CheckCircle2 size={14} />
              )}
              <span>
                {isSubmittedLocked
                  ? "Submitted"
                  : running && runningAction === "submit"
                  ? "Submitting..."
                  : "Submit Code"}
              </span>
            </button>
          )}
        </div>
      </div>

      <div
        ref={editorHostRef}
        className={`code-editor-codemirror${disabled ? " is-disabled" : ""}`}
        aria-label="Code editor"
      />

      <div className="code-editor-footer">
        <span className="code-footer-meta">
          {langMeta.label} • {tabSpaces}-space Tab • Auto-Close Brackets &amp;
          Quotes • {lineCount} {lineCount === 1 ? "line" : "lines"}
        </span>

        {(onRun || (onSubmit && submitPlacement !== "top")) && (
          <div className="code-editor-actions">
            {onRun && (
              <button
                type="button"
                className="code-editor-run-btn"
                disabled={disabled || running || isSubmittedLocked}
                onClick={onRun}
              >
                {running && runningAction === "run" ? (
                  <Loader2 size={14} className="coding-btn-spin" />
                ) : (
                  <Play size={14} />
                )}
                <span>
                  {running && runningAction === "run"
                    ? "Running..."
                    : "Run Code"}
                </span>
              </button>
            )}

            {onSubmit && submitPlacement !== "top" && (
              <button
                type="button"
                className="code-editor-submit-btn"
                disabled={disabled || running || isSubmittedLocked}
                onClick={onSubmit}
              >
                {running && runningAction === "submit" ? (
                  <Loader2 size={14} className="coding-btn-spin" />
                ) : (
                  <CheckCircle2 size={14} />
                )}
                <span>
                  {isSubmittedLocked
                    ? "Submitted"
                    : running && runningAction === "submit"
                    ? "Submitting..."
                    : "Submit Code"}
                </span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
