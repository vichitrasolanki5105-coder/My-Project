export const DEFAULT_STARTER_CODE = {
  javascript: `const fs = require("fs");
const input = fs.readFileSync(0, "utf8").trim();

function solve(data) {
  // Write your solution here
  return "";
}

console.log(solve(input));`,
  python: `import sys

def solve():
    data = sys.stdin.read().strip()
    # Write your solution here
    pass

if __name__ == "__main__":
    solve()`,
  java: `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
    }
}`,
  cpp: `#include <iostream>
using namespace std;

int main() {
    // Write your solution here
    return 0;
}`,
};

export function getDefaultStarterCode(language = "javascript") {
  return DEFAULT_STARTER_CODE[language] || DEFAULT_STARTER_CODE.javascript;
}

/**
 * Expands accidentally single-line brace-delimited starter templates into clean,
 * multi-line indented code while leaving already multi-line code untouched.
 */
function expandSingleLineBraceCode(code, indentStr = "    ") {
  let out = "";
  let indentLevel = 0;
  let parenDepth = 0;
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  let escaped = false;

  const trimTrailingSpaces = () => {
    out = out.replace(/[ \t]+$/, "");
  };

  const appendNewline = (level) => {
    trimTrailingSpaces();
    out += "\n" + indentStr.repeat(Math.max(0, level));
  };

  for (let i = 0; i < code.length; i += 1) {
    const ch = code[i];

    if (escaped) {
      out += ch;
      escaped = false;
      continue;
    }

    if (ch === "\\" && (inSingle || inDouble || inTemplate)) {
      out += ch;
      escaped = true;
      continue;
    }

    if (ch === "'" && !inDouble && !inTemplate) {
      inSingle = !inSingle;
      out += ch;
      continue;
    }
    if (ch === '"' && !inSingle && !inTemplate) {
      inDouble = !inDouble;
      out += ch;
      continue;
    }
    if (ch === "`" && !inSingle && !inDouble) {
      inTemplate = !inTemplate;
      out += ch;
      continue;
    }

    if (inSingle || inDouble || inTemplate) {
      out += ch;
      continue;
    }

    if (ch === "(") {
      parenDepth += 1;
      out += ch;
      continue;
    }

    if (ch === ")") {
      parenDepth = Math.max(0, parenDepth - 1);
      out += ch;
      continue;
    }

    if (ch === "{") {
      trimTrailingSpaces();
      if (out.length > 0 && !out.endsWith("\n")) {
        out += " ";
      }
      out += "{";
      indentLevel += 1;
      appendNewline(indentLevel);
      while (code[i + 1] === " " || code[i + 1] === "\t") {
        i += 1;
      }
      continue;
    }

    if (ch === "}") {
      indentLevel = Math.max(0, indentLevel - 1);
      appendNewline(indentLevel);
      out += "}";
      if (code[i + 1] && code[i + 1] !== ";" && code[i + 1] !== ",") {
        appendNewline(indentLevel);
        while (code[i + 1] === " " || code[i + 1] === "\t") {
          i += 1;
        }
      }
      continue;
    }

    if (ch === ";" && parenDepth === 0) {
      out += ";";
      appendNewline(indentLevel);
      while (code[i + 1] === " " || code[i + 1] === "\t") {
        i += 1;
      }
      continue;
    }

    out += ch;
  }

  return out
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Normalizes line breaks (\r\n -> \n), unescapes literal \n when code is stuck on one line,
 * and formats compacted single-line starter code so the editor always renders multi-line code.
 */
export function normalizeCodeFormatting(rawCode, language = "javascript") {
  if (typeof rawCode !== "string") {
    return "";
  }

  let normalized = rawCode.replace(/\r\n?/g, "\n");
  if (!normalized.trim()) {
    return "";
  }

  // Recover double-escaped AI JSON strings (e.g. "import java.util.*;\\npublic class Main...")
  if (!normalized.includes("\n") && normalized.includes("\\n")) {
    normalized = normalized
      .replace(/\\r\\n/g, "\n")
      .replace(/\\n/g, "\n")
      .replace(/\\t/g, language === "javascript" ? "  " : "    ");
  }

  // If still a single line of compacted C-family statements, expand cleanly into multi-line code
  if (
    !normalized.includes("\n") &&
    language !== "python" &&
    (normalized.includes("{") || normalized.includes(";"))
  ) {
    const indent = language === "javascript" ? "  " : "    ";
    normalized = expandSingleLineBraceCode(normalized, indent);
  }

  return normalized;
}
