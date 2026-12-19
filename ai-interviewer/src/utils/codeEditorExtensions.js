import { EditorState } from "@codemirror/state";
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
  closeBrackets,
  closeBracketsKeymap,
} from "@codemirror/autocomplete";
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

const AUTO_CLOSE_BRACKETS_BY_LANG = {
  javascript: ["(", "[", "{", "'", '"', "`"],
  python: ["(", "[", "{", "'", '"', "'''", '"""'],
  java: ["(", "[", "{", "'", '"'],
  cpp: ["(", "[", "{", "'", '"'],
};

const NEWLINE_BRACKET_PAIRS = new Map([
  ["(", ")"],
  ["{", "}"],
  ["[", "]"],
]);

/**
 * Returns language grammar, indent unit, tab size, and explicit closeBrackets config
 * for JavaScript, Python, Java, and C++.
 */
export function getLanguageExtension(language) {
  const norm = AUTO_CLOSE_BRACKETS_BY_LANG[language] ? language : "javascript";
  const closeBracketsConfig = EditorState.languageData.of(() => [
    {
      closeBrackets: {
        brackets: AUTO_CLOSE_BRACKETS_BY_LANG[norm],
      },
    },
  ]);

  switch (norm) {
    case "python":
      return [
        python(),
        closeBracketsConfig,
        indentUnit.of("    "),
        EditorState.tabSize.of(4),
      ];
    case "java":
      return [
        java(),
        closeBracketsConfig,
        indentUnit.of("    "),
        EditorState.tabSize.of(4),
      ];
    case "cpp":
      return [
        cpp(),
        closeBracketsConfig,
        indentUnit.of("    "),
        EditorState.tabSize.of(4),
      ];
    case "javascript":
    default:
      return [
        javascript(),
        closeBracketsConfig,
        indentUnit.of("  "),
        EditorState.tabSize.of(2),
      ];
  }
}

/**
 * Expands `(|)`, `{|}`, or `[|]` on Enter so the cursor lands on a properly indented
 * blank line and the closing bracket drops cleanly onto the following line.
 */
export function insertNewlineInsideBrackets({ state, dispatch }) {
  const { main } = state.selection;
  if (!main.empty) return false;

  const pos = main.head;
  if (pos <= 0 || pos >= state.doc.length) return false;

  const prevChar = state.doc.sliceString(pos - 1, pos);
  const nextChar = state.doc.sliceString(pos, pos + 1);
  if (NEWLINE_BRACKET_PAIRS.get(prevChar) !== nextChar) {
    return false;
  }

  const line = state.doc.lineAt(pos);
  const baseIndent = (line.text.match(/^[ \t]*/) || [""])[0];
  const unit = state.facet(indentUnit) || "  ";
  const innerIndent = `${baseIndent}${unit}`;
  const insertText = `\n${innerIndent}\n${baseIndent}`;

  dispatch(
    state.update({
      changes: { from: pos, to: pos, insert: insertText },
      selection: { anchor: pos + 1 + innerIndent.length },
      scrollIntoView: true,
      userEvent: "input",
    })
  );
  return true;
}

export function createCodeEditorExtensions({
  language = "javascript",
  disabled = false,
  languageCompartment,
  editableCompartment,
  onDocChanged,
} = {}) {
  const langExt = getLanguageExtension(language);
  const editExt = [
    EditorView.editable.of(!disabled),
    EditorState.readOnly.of(disabled),
  ];

  return [
    lineNumbers(),
    highlightActiveLineGutter(),
    history(),
    foldGutter(),
    drawSelection(),
    dropCursor(),
    EditorState.allowMultipleSelections.of(true),
    indentOnInput(),
    bracketMatching(),
    closeBrackets(),
    rectangularSelection(),
    crosshairCursor(),
    highlightActiveLine(),
    syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
    oneDark,
    languageCompartment ? languageCompartment.of(langExt) : langExt,
    editableCompartment ? editableCompartment.of(editExt) : editExt,
    keymap.of([
      { key: "Enter", run: insertNewlineInsideBrackets },
      ...closeBracketsKeymap,
      ...defaultKeymap,
      ...historyKeymap,
      ...foldKeymap,
      indentWithTab,
    ]),
    ...(onDocChanged
      ? [
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              onDocChanged(update.state.doc.toString());
            }
          }),
        ]
      : []),
  ];
}
