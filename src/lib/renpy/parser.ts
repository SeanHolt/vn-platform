export type RpyLiteral = string | number | boolean;

export type RpyStmt =
  | { kind: "define_char"; alias: string; displayName: string; line: number }
  | { kind: "default_var"; name: string; value: RpyLiteral; line: number }
  | { kind: "label"; name: string; body: RpyStmt[]; line: number }
  | { kind: "jump"; target: string; line: number }
  | { kind: "return"; line: number }
  | { kind: "scene"; assetName: string; line: number }

  | { kind: "show"; spriteName: string; position: "LEFT" | "CENTER" | "RIGHT"; line: number }
  | { kind: "hide"; spriteName: string; line: number }
  | {
      kind: "audio";
      channel: "BGM" | "SFX";
      action: "PLAY" | "STOP";
      assetName: string | null;
      loop: boolean;
      line: number;
    }
  | {
      kind: "assign";
      name: string;
      operation: "SET" | "ADD" | "SUBTRACT";
      value: RpyLiteral;
      line: number;
    }
  | {
      kind: "if";
      variable: string;
      operator: "==" | "!=" | ">" | "<" | ">=" | "<=";
      value: RpyLiteral;
      thenBody: RpyStmt[];
      elseBody: RpyStmt[];
      line: number;
    }
  | {
      kind: "menu";
      prompt: string;
      choices: { text: string; body: RpyStmt[]; line: number }[];
      line: number;
    }

  | { kind: "dialogue"; speakerAlias: string | null; text: string; line: number };

export type RpyParseResult = {
  statements: RpyStmt[];
  warnings: string[];
};

type IndentedLine = {
  indent: number;
  text: string;
  line: number;
};

export function parseRpyLiteral(raw: string): RpyLiteral {
  const trimmed = raw.trim();
  if (trimmed === "True" || trimmed === "true") return true;
  if (trimmed === "False" || trimmed === "false") return false;
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).replace(/\\"/g, '"').replace(/\\'/g, "'");
  }
  const num = Number(trimmed);
  if (!Number.isNaN(num) && trimmed !== "") return num;
  return trimmed;
}
function tokenizeLines(source: string): IndentedLine[] {
  const result: IndentedLine[] = [];
  const rawLines = source.replace(/\r\n/g, "\n").split("\n");

  for (let i = 0; i < rawLines.length; i += 1) {
    const raw = rawLines[i].replace(/\t/g, "    ");
    const stripped = raw.trim();
    if (!stripped || stripped.startsWith("#")) continue;

    // Strip inline comments outside quoted strings
    let inQuote: string | null = null;
    let clean = "";
    for (let c = 0; c < stripped.length; c += 1) {
      const ch = stripped[c];
      if ((ch === '"' || ch === "'") && stripped[c - 1] !== "\\") {
        inQuote = inQuote === ch ? null : inQuote === null ? ch : inQuote;
      }
      if (ch === "#" && !inQuote) break;
      clean += ch;
    }

    const finalText = clean.trim();
    if (!finalText) continue;

    const indent = raw.search(/\S/);
    result.push({ indent: indent < 0 ? 0 : indent, text: finalText, line: i + 1 });
  }
  return result;
}

function collectChildBlock(
  lines: IndentedLine[],
  startIdx: number,
  parentIndent: number
): { block: IndentedLine[]; nextIdx: number } {
  const block: IndentedLine[] = [];
  let idx = startIdx;
  while (idx < lines.length && lines[idx].indent > parentIndent) {
    block.push(lines[idx]);
    idx += 1;
  }
  return { block, nextIdx: idx };
}
function parseBlock(lines: IndentedLine[], warnings: string[]): RpyStmt[] {
  const stmts: RpyStmt[] = [];
  let i = 0;

  while (i < lines.length) {
    const curr = lines[i];
    const t = curr.text;

    // Unsupported block headers (python:, screen:, init python:, transform:)
    if (/^(init\s+)?(python|screen|transform|style)\b.*:$/.test(t)) {
      warnings.push(`Line ${curr.line}: Skipped unsupported Ren'Py block "${t}".`);
      const { nextIdx } = collectChildBlock(lines, i + 1, curr.indent);
      i = nextIdx;
      continue;
    }

    // define e = Character("Eileen")
    const charMatch = t.match(/^define\s+([a-zA-Z0-9_]+)\s*=\s*Character\(\s*["'](.+?)["']/);
    if (charMatch) {
      stmts.push({ kind: "define_char", alias: charMatch[1], displayName: charMatch[2], line: curr.line });
      i += 1;
      continue;
    }

    // default points = 0
    const defMatch = t.match(/^default\s+([a-zA-Z0-9_]+)\s*=\s*(.+)$/);
    if (defMatch) {
      stmts.push({ kind: "default_var", name: defMatch[1], value: parseRpyLiteral(defMatch[2]), line: curr.line });
      i += 1;
      continue;
    }

    // label start:
    const labelMatch = t.match(/^label\s+([a-zA-Z0-9_]+)\s*:$/);
    if (labelMatch) {
      const { block, nextIdx } = collectChildBlock(lines, i + 1, curr.indent);
      stmts.push({ kind: "label", name: labelMatch[1], body: parseBlock(block, warnings), line: curr.line });
      i = nextIdx;
      continue;
    }

    // menu:
    if (t === "menu:") {
      const { block, nextIdx } = collectChildBlock(lines, i + 1, curr.indent);
      let prompt = "Choose an option";
      const choices: { text: string; body: RpyStmt[]; line: number }[] = [];
      let m = 0;
      while (m < block.length) {
        const mLine = block[m];
        const optMatch = mLine.text.match(/^["'](.+?)["']\s*:$/);
        if (optMatch) {
          const sub = collectChildBlock(block, m + 1, mLine.indent);
          choices.push({ text: optMatch[1], body: parseBlock(sub.block, warnings), line: mLine.line });
          m = sub.nextIdx;
        } else {
          const sayMatch = mLine.text.match(/^(?:[a-zA-Z0-9_]+\s+)?["'](.+?)["']$/);
          if (sayMatch) prompt = sayMatch[1];
          m += 1;
        }
      }
      if (choices.length > 0) {
        stmts.push({ kind: "menu", prompt, choices, line: curr.line });
      }
      i = nextIdx;
      continue;
    }

    // if var >= 5:
    const ifMatch = t.match(/^if\s+([a-zA-Z0-9_]+)\s*(==|!=|>=|<=|>|<)\s*(.+):$/);
    if (ifMatch) {
      const thenSub = collectChildBlock(lines, i + 1, curr.indent);
      let nextIdx = thenSub.nextIdx;
      let elseBody: RpyStmt[] = [];
      if (nextIdx < lines.length && lines[nextIdx].indent === curr.indent && lines[nextIdx].text === "else:") {
        const elseSub = collectChildBlock(lines, nextIdx + 1, curr.indent);
        elseBody = parseBlock(elseSub.block, warnings);
        nextIdx = elseSub.nextIdx;
      }
      stmts.push({
        kind: "if",
        variable: ifMatch[1],
        operator: ifMatch[2] as "==" | "!=" | ">" | "<" | ">=" | "<=",
        value: parseRpyLiteral(ifMatch[3]),
        thenBody: parseBlock(thenSub.block, warnings),
        elseBody,
        line: curr.line,
      });
      i = nextIdx;
      continue;
    }

    // $ var += 1 or $ flag = True
    const assignMatch = t.match(/^\$\s*([a-zA-Z0-9_]+)\s*(\+=|-=|=)\s*(.+)$/);
    if (assignMatch) {
      const op = assignMatch[2] === "+=" ? "ADD" : assignMatch[2] === "-=" ? "SUBTRACT" : "SET";
      stmts.push({ kind: "assign", name: assignMatch[1], operation: op, value: parseRpyLiteral(assignMatch[3]), line: curr.line });
      i += 1;
      continue;
    }

    // scene bg_name
    const sceneMatch = t.match(/^scene\s+([a-zA-Z0-9_ -]+?)(?:\s+with\s+.+)?$/);
    if (sceneMatch) {
      stmts.push({ kind: "scene", assetName: sceneMatch[1].trim(), line: curr.line });
      i += 1;
      continue;
    }

    // show sprite_name [at left|center|right]
    const showMatch = t.match(/^show\s+([a-zA-Z0-9_ -]+?)(?:\s+at\s+(left|center|right))?(?:\s+with\s+.+)?$/i);
    if (showMatch) {
      const rawPos = (showMatch[2] || "CENTER").toUpperCase();
      const position = rawPos === "LEFT" || rawPos === "RIGHT" ? rawPos : "CENTER";
      stmts.push({ kind: "show", spriteName: showMatch[1].trim(), position, line: curr.line });
      i += 1;
      continue;
    }

    // hide sprite_name
    const hideMatch = t.match(/^hide\s+([a-zA-Z0-9_ -]+?)(?:\s+with\s+.+)?$/);
    if (hideMatch) {
      stmts.push({ kind: "hide", spriteName: hideMatch[1].trim(), line: curr.line });
      i += 1;
      continue;
    }

    // play/stop music|sound
    const playMatch = t.match(/^play\s+(music|sound)\s+["'](.+?)["'](?:\s+(noloop|loop))?/);
    if (playMatch) {
      const channel = playMatch[1] === "music" ? "BGM" : "SFX";
      const loop = channel === "BGM" ? playMatch[3] !== "noloop" : playMatch[3] === "loop";
      stmts.push({ kind: "audio", channel, action: "PLAY", assetName: playMatch[2], loop, line: curr.line });
      i += 1;
      continue;
    }
    const stopMatch = t.match(/^stop\s+(music|sound)\b/);
    if (stopMatch) {
      stmts.push({ kind: "audio", channel: stopMatch[1] === "music" ? "BGM" : "SFX", action: "STOP", assetName: null, loop: false, line: curr.line });
      i += 1;
      continue;
    }

    // jump target_label / return
    const jumpMatch = t.match(/^jump\s+([a-zA-Z0-9_]+)$/);
    if (jumpMatch) {
      stmts.push({ kind: "jump", target: jumpMatch[1], line: curr.line });
      i += 1;
      continue;
    }
    if (t === "return") {
      stmts.push({ kind: "return", line: curr.line });
      i += 1;
      continue;
    }

    // Dialogue: e "Hello" or "Narrator text"
    const dlgMatch = t.match(/^(?:([a-zA-Z0-9_]+)\s+)?["'](.*)["']$/);
    if (dlgMatch) {
      stmts.push({
        kind: "dialogue",
        speakerAlias: dlgMatch[1] ?? null,
        text: dlgMatch[2].replace(/\\"/g, '"').replace(/\\n/g, "\n"),
        line: curr.line,
      });
      i += 1;
      continue;
    }

    warnings.push(`Line ${curr.line}: Unrecognized statement "${t}".`);
    i += 1;
  }

  return stmts;
}

export function parseRenpyScript(source: string): RpyParseResult {
  const warnings: string[] = [];
  const lines = tokenizeLines(source);
  const statements = parseBlock(lines, warnings);
  return { statements, warnings };
}
