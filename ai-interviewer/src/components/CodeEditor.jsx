import { useEffect, useMemo, useRef } from "react";
import { RotateCcw } from "lucide-react";
import { Compartment, EditorState } from "@codemirror/state";
import {
  EditorView,
  crosshairCursor,
  drawSelection,
  dropCursor,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
  rectangularSelection,
} from "@codemirror/view";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from "@codemirror/commands";
import {
  bracketMatching,
  defaultHighlightStyle,
  foldGutter,
  foldKeymap,
  indentOnInput,
  indentUnit,
  syntaxHighlighting,
} from "@codemirror/language";
import { oneDark } from "@codemirror/theme-one-dark";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { java } from "@codemirror/lang-java";
import { cpp } from "@codemirror/lang-cpp";
import "./CodeEditor.css";

function getLanguageExtension(language) {
  switch (language) {
    case "python":
      return [python(), indentUnit.of("    "), EditorState.tabSize.of(4)];
    case "java":
      return [java(), indentUnit.of("    "), EditorState.tabSize.of(4)];
    case "cpp":
      return [cpp(), indentUnit.of("    "), EditorState.tabSize.of(4)];
    case "javascript":
    default:
      return [javascript(), indentUnit.of("  "), EditorState.tabSize.of(2)];
  }
}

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
      extensions: [
        lineNumbers(),
        highlightActiveLineGutter(),
        history(),
        foldGutter(),
        drawSelection(),
        dropCursor(),
        EditorState.allowMultipleSelections.of(true),
        indentOnInput(),
        bracketMatching(),
        rectangularSelection(),
        crosshairCursor(),
        highlightActiveLine(),
        syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
        oneDark,
        languageCompartment.of(getLanguageExtension(language)),
        editableCompartment.of([
          EditorView.editable.of(!disabled),
          EditorState.readOnly.of(disabled),
        ]),
        keymap.of([
          ...defaultKeymap,
          ...historyKeymap,
          ...foldKeymap,
          indentWithTab,
        ]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            const nextDoc = update.state.doc.toString();
            onChangeRef.current?.(nextDoc);
          }
        }),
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

  // Reconfigure language syntax highlighting and indent unit when language changes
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

  const lineCount = useMemo(
    () => Math.max(1, normalizedValue.split("\n").length),
    [normalizedValue]
  );

  const languageLabelMap = {
    javascript: "JavaScript (Node.js)",
    python: "Python 3",
    java: "Java (OpenJDK)",
    cpp: "C++17 (GCC)",
  };

  return (
    <div className="code-editor-shell">
      <div className="code-editor-toolbar">
        <div className="code-editor-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <span className="code-editor-lang-pill">
          {languageLabelMap[language] || language}
        </span>

        {onReset && (
          <button
            type="button"
            className="code-reset-btn"
            disabled={disabled}
            onClick={onReset}
          >
            <RotateCcw size={13} />
            <span>Reset Template</span>
          </button>
        )}
      </div>

      <div
        ref={editorHostRef}
        className={`code-editor-codemirror${disabled ? " is-disabled" : ""}`}
        aria-label="Code editor"
      />

      <div className="code-editor-footer">
        <span>Tab / Enter Auto-Indent Enabled</span>
        <span>{lineCount} {lineCount === 1 ? "line" : "lines"}</span>
      </div>
    </div>
  );
}
