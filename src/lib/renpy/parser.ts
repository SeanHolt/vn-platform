export type RpyLiteral = string | number | boolean;

export type RpyConditionClause = {
  variable: string;
  operator: "==" | "!=" | ">" | "<" | ">=" | "<=";
  value: RpyLiteral;
};

export type RpyConditionExpr = {
  combinator: "AND" | "OR";
  clauses: RpyConditionClause[];
};

export type RpyStmt =
  | {
      kind: "define_char";
      alias: string;
      displayName: string;
      color: string | null;
      line: number;
    }
  | { kind: "default_var"; name: string; value: RpyLiteral; line: number }
  | { kind: "label"; name: string; body: RpyStmt[]; line: number }
  | { kind: "jump"; target: string; line: number }
  | { kind: "call"; target: string; line: number }
  | { kind: "return"; line: number }
  | { kind: "voice"; assetName: string; line: number }
  | {
      kind: "scene";
      assetName: string;
      transition: "NONE" | "FADE" | "DISSOLVE" | "SLIDE_LEFT" | "SLIDE_RIGHT";
      cameraEffect: "NONE" | "SHAKE" | "FLASH";
      isCg: boolean;
      line: number;
    }
  | {
      kind: "show";
      spriteName: string;
      position: "LEFT" | "CENTER" | "RIGHT";
      line: number;
    }
  | { kind: "hide"; spriteName: string; line: number }
  | {
      kind: "with_fx";
      transition: "NONE" | "FADE" | "DISSOLVE" | "SLIDE_LEFT" | "SLIDE_RIGHT";
      cameraEffect: "NONE" | "SHAKE" | "FLASH";
      line: number;
    }
  | { kind: "ending"; title: string; subtitle: string; line: number }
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
      kind: "if_chain";
      branches: { condition: RpyConditionExpr; body: RpyStmt[] }[];
      elseBody: RpyStmt[];
      line: number;
    }
  | {
      kind: "menu";
      prompt: string;
      choices: {
        text: string;
        condition?: RpyConditionClause;
        body: RpyStmt[];
        line: number;
      }[];
      line: number;
    }
  | {
      kind: "dialogue";
      speakerAlias: string | null;
      text: string;
      transition: "NONE" | "FADE" | "DISSOLVE" | "SLIDE_LEFT" | "SLIDE_RIGHT";
      cameraEffect: "NONE" | "SHAKE" | "FLASH";
      line: number;
    }
  | { kind: "cutscene"; assetName: string; line: number }
  | { kind: "composite_image"; tag: string; layers: string[]; line: number }
  | {
      kind: "imagemap";
      name: string;
      ground: string | null;
      hotspots: {
        x: number;
        y: number;
        width: number;
        height: number;
        target: string;
        line: number;
      }[];
      line: number;
    };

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
    return trimmed
      .slice(1, -1)
      .replace(/\\"/g, '"')
      .replace(/\\'/g, "'")
      .replace(/\[([a-zA-Z0-9_]+)\]/g, "{$1}");
  }
  const num = Number(trimmed);
  if (!Number.isNaN(num) && trimmed !== "") return num;
  return trimmed;
}
function parseSingleClause(raw: string): RpyConditionClause | null {
  const trimmed = raw
    .trim()
    .replace(/^\(+|\)+$/g, "")
    .trim();
  const cmp = trimmed.match(/^([a-zA-Z0-9_]+)\s*(==|!=|>=|<=|>|<)\s*(.+)$/);
  if (cmp) {
    return {
      variable: cmp[1],
      operator: cmp[2] as RpyConditionClause["operator"],
      value: parseRpyLiteral(cmp[3]),
    };
  }
  const notMatch = trimmed.match(/^not\s+([a-zA-Z0-9_]+)$/);
  if (notMatch) {
    return { variable: notMatch[1], operator: "==", value: false };
  }
  if (/^[a-zA-Z0-9_]+$/.test(trimmed)) {
    return { variable: trimmed, operator: "==", value: true };
  }
  return null;
}

function parseConditionExpr(rawExpr: string): RpyConditionExpr | null {
  const hasOr = /\s+or\s+/i.test(rawExpr);
  const parts = rawExpr.split(hasOr ? /\s+or\s+/i : /\s+and\s+/i);
  const clauses: RpyConditionClause[] = [];
  for (const part of parts) {
    const clause = parseSingleClause(part);
    if (!clause) return null;
    clauses.push(clause);
  }
  return { combinator: hasOr ? "OR" : "AND", clauses };
}

function parseWithClause(rawWith?: string): {
  transition: "NONE" | "FADE" | "DISSOLVE" | "SLIDE_LEFT" | "SLIDE_RIGHT";
  cameraEffect: "NONE" | "SHAKE" | "FLASH";
} {
  const w = (rawWith ?? "").toLowerCase().trim();
  let transition: "NONE" | "FADE" | "DISSOLVE" | "SLIDE_LEFT" | "SLIDE_RIGHT" =
    "NONE";
  let cameraEffect: "NONE" | "SHAKE" | "FLASH" = "NONE";

  if (w.includes("fade")) transition = "FADE";
  else if (w.includes("dissolve")) transition = "DISSOLVE";
  else if (w.includes("slideleft") || w.includes("easeinright"))
    transition = "SLIDE_LEFT";
  else if (w.includes("slideright") || w.includes("easeinleft"))
    transition = "SLIDE_RIGHT";

  if (w.includes("punch") || w.includes("shake")) cameraEffect = "SHAKE";
  else if (w.includes("flash")) cameraEffect = "FLASH";

  return { transition, cameraEffect };
}

function tokenizeLines(source: string): IndentedLine[] {
  const result: IndentedLine[] = [];
  const rawLines = source.replace(/\r\n/g, "\n").split("\n");

  for (let i = 0; i < rawLines.length; i += 1) {
    const raw = rawLines[i].replace(/\t/g, "    ");
    const stripped = raw.trim();
    if (!stripped) continue;

    if (/^#\s*(cg|ending\s*:)/i.test(stripped)) {
      const indent = raw.search(/\S/);
      result.push({
        indent: indent < 0 ? 0 : indent,
        text: stripped.replace(/^#\s*/, "@"),
        line: i + 1,
      });
      continue;
    }
    if (stripped.startsWith("#")) continue;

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
    result.push({
      indent: indent < 0 ? 0 : indent,
      text: finalText,
      line: i + 1,
    });
  }
  return result;
}

function collectChildBlock(
  lines: IndentedLine[],
  startIdx: number,
  parentIndent: number,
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

    if (/^(init\s+)?(python|screen|transform|style)\b.*:$/.test(t)) {
      warnings.push(
        `Line ${curr.line}: Skipped unsupported Ren'Py block "${t}".`,
      );
      const { nextIdx } = collectChildBlock(lines, i + 1, curr.indent);
      i = nextIdx;
      continue;
    }

    // image astra happy = Composite((400, 800), (0, 0), "astra_body.png", (0, 0), "astra_happy.png")
    const compMatch = t.match(
      /^image\s+([a-zA-Z0-9_ -]+?)\s*=\s*Composite\((.+)\)$/i,
    );
    if (compMatch) {
      const layerFiles = Array.from(
        compMatch[2].matchAll(/["']([^"']+\.(?:png|webp|jpg|jpeg))["']/gi),
      ).map((m) => m[1]);
      if (layerFiles.length > 0) {
        stmts.push({
          kind: "composite_image",
          tag: compMatch[1].trim(),
          layers: layerFiles,
          line: curr.line,
        });
      }
      i += 1;
      continue;
    }

    // layeredimage astra: -> collects always / default attribute image paths
    const layeredMatch = t.match(/^layeredimage\s+([a-zA-Z0-9_]+)\s*:$/i);
    if (layeredMatch) {
      const { block, nextIdx } = collectChildBlock(lines, i + 1, curr.indent);
      const layerFiles: string[] = [];
      for (const bLine of block) {
        const imgHit = bLine.text.match(
          /["']([^"']+\.(?:png|webp|jpg|jpeg))["']/i,
        );
        if (
          imgHit &&
          (bLine.text.startsWith("always") || bLine.text.includes("default"))
        ) {
          layerFiles.push(imgHit[1]);
        }
      }
      if (layerFiles.length > 0) {
        stmts.push({
          kind: "composite_image",
          tag: layeredMatch[1].trim(),
          layers: layerFiles,
          line: curr.line,
        });
      }
      i = nextIdx;
      continue;
    }

    const movieMatch = t.match(
      /^(?:\$\s*)?renpy\.movie_cutscene\(\s*["'](.+?)["']\s*\)/,
    );
    if (movieMatch) {
      stmts.push({
        kind: "cutscene",
        assetName: movieMatch[1],
        line: curr.line,
      });
      i += 1;
      continue;
    }
    // define e = Character("Eileen", color="#818cf8") or DynamicCharacter(...)
    const charMatch = t.match(
      /^define\s+([a-zA-Z0-9_]+)\s*=\s*(?:Dynamic)?Character\(\s*["'](.+?)["'](.*)$/,
    );
    if (charMatch) {
      const colorMatch = charMatch[3].match(
        /color\s*=\s*["'](#[0-9a-fA-F]{6})["']/,
      );
      stmts.push({
        kind: "define_char",
        alias: charMatch[1],
        displayName: charMatch[2].replace(/\[([a-zA-Z0-9_]+)\]/g, "{$1}"),
        color: colorMatch ? colorMatch[1] : null,
        line: curr.line,
      });
      i += 1;
      continue;
    }

    const defMatch = t.match(/^default\s+([a-zA-Z0-9_]+)\s*=\s*(.+)$/);
    if (defMatch) {
      stmts.push({
        kind: "default_var",
        name: defMatch[1],
        value: parseRpyLiteral(defMatch[2]),
        line: curr.line,
      });
      i += 1;
      continue;
    }

    const labelMatch = t.match(/^label\s+([a-zA-Z0-9_]+)\s*:$/);
    if (labelMatch) {
      const { block, nextIdx } = collectChildBlock(lines, i + 1, curr.indent);
      stmts.push({
        kind: "label",
        name: labelMatch[1],
        body: parseBlock(block, warnings),
        line: curr.line,
      });
      i = nextIdx;
      continue;
    }

    // menu: with optional `if condition:` on choices
    if (t === "menu:") {
      const { block, nextIdx } = collectChildBlock(lines, i + 1, curr.indent);
      let prompt = "Choose an option";
      const choices: {
        text: string;
        condition?: RpyConditionClause;
        body: RpyStmt[];
        line: number;
      }[] = [];
      let m = 0;
      while (m < block.length) {
        const mLine = block[m];
        const optMatch = mLine.text.match(
          /^["'](.+?)["'](?:\s+if\s+(.+?))?\s*:$/,
        );
        if (optMatch) {
          const sub = collectChildBlock(block, m + 1, mLine.indent);
          const cond = optMatch[2]
            ? (parseSingleClause(optMatch[2]) ?? undefined)
            : undefined;
          choices.push({
            text: optMatch[1].replace(/\[([a-zA-Z0-9_]+)\]/g, "{$1}"),
            condition: cond,
            body: parseBlock(sub.block, warnings),
            line: mLine.line,
          });
          m = sub.nextIdx;
        } else {
          const sayMatch = mLine.text.match(
            /^(?:[a-zA-Z0-9_]+\s+)?["'](.+?)["']$/,
          );
          if (sayMatch)
            prompt = sayMatch[1].replace(/\[([a-zA-Z0-9_]+)\]/g, "{$1}");
          m += 1;
        }
      }
      if (choices.length > 0) {
        stmts.push({ kind: "menu", prompt, choices, line: curr.line });
      }
      i = nextIdx;
      continue;
    }

    // if / elif / else chain
    const ifMatch = t.match(/^if\s+(.+):$/);
    if (ifMatch) {
      const firstCond = parseConditionExpr(ifMatch[1]);
      const thenSub = collectChildBlock(lines, i + 1, curr.indent);
      let nextIdx = thenSub.nextIdx;
      const branches: { condition: RpyConditionExpr; body: RpyStmt[] }[] = [];
      if (firstCond) {
        branches.push({
          condition: firstCond,
          body: parseBlock(thenSub.block, warnings),
        });
      } else {
        warnings.push(
          `Line ${curr.line}: Complex condition "${ifMatch[1]}" could not be parsed.`,
        );
      }

      while (nextIdx < lines.length && lines[nextIdx].indent === curr.indent) {
        const elifMatch = lines[nextIdx].text.match(/^elif\s+(.+):$/);
        if (!elifMatch) break;
        const elifCond = parseConditionExpr(elifMatch[1]);
        const elifSub = collectChildBlock(lines, nextIdx + 1, curr.indent);
        if (elifCond) {
          branches.push({
            condition: elifCond,
            body: parseBlock(elifSub.block, warnings),
          });
        }
        nextIdx = elifSub.nextIdx;
      }

      let elseBody: RpyStmt[] = [];
      if (
        nextIdx < lines.length &&
        lines[nextIdx].indent === curr.indent &&
        lines[nextIdx].text === "else:"
      ) {
        const elseSub = collectChildBlock(lines, nextIdx + 1, curr.indent);
        elseBody = parseBlock(elseSub.block, warnings);
        nextIdx = elseSub.nextIdx;
      }

      if (branches.length > 0) {
        stmts.push({ kind: "if_chain", branches, elseBody, line: curr.line });
      }
      i = nextIdx;
      continue;
    }

    const assignMatch = t.match(/^\$\s*([a-zA-Z0-9_]+)\s*(\+=|-=|=)\s*(.+)$/);
    if (assignMatch) {
      const op =
        assignMatch[2] === "+="
          ? "ADD"
          : assignMatch[2] === "-="
            ? "SUBTRACT"
            : "SET";
      stmts.push({
        kind: "assign",
        name: assignMatch[1],
        operation: op,
        value: parseRpyLiteral(assignMatch[3]),
        line: curr.line,
      });
      i += 1;
      continue;
    }

    const endDirective = t.match(/^@ending\s*:\s*(.+)$/i);
    if (endDirective) {
      const [rawTitle, rawSub] = endDirective[1].split("|");
      stmts.push({
        kind: "ending",
        title: (rawTitle || "Ending").trim(),
        subtitle: (rawSub || "").trim(),
        line: curr.line,
      });
      i += 1;
      continue;
    }
    const screenMatch = t.match(/^screen\s+([a-zA-Z0-9_]+)\s*\(.*\)\s*:$/);
    if (screenMatch) {
      const { block, nextIdx } = collectChildBlock(lines, i + 1, curr.indent);
      const hasImagemap = block.some((b) => b.text === "imagemap:");
      if (hasImagemap) {
        let ground: string | null = null;
        const hotspots: {
          x: number;
          y: number;
          width: number;
          height: number;
          target: string;
          line: number;
        }[] = [];
        for (const bLine of block) {
          const gMatch = bLine.text.match(/^ground\s+["'](.+?)["']$/);
          if (gMatch) ground = gMatch[1];
          const hsMatch = bLine.text.match(
            /^hotspot\s*\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)\s+action\s+Jump\(\s*["']([a-zA-Z0-9_]+)["']\s*\)/,
          );
          if (hsMatch) {
            hotspots.push({
              x: Math.min(90, Math.round((Number(hsMatch[1]) / 1920) * 100)),
              y: Math.min(90, Math.round((Number(hsMatch[2]) / 1080) * 100)),
              width: Math.max(8, Math.round((Number(hsMatch[3]) / 1920) * 100)),
              height: Math.max(
                8,
                Math.round((Number(hsMatch[4]) / 1080) * 100),
              ),
              target: hsMatch[5],
              line: bLine.line,
            });
          }
        }
        if (hotspots.length > 0) {
          stmts.push({
            kind: "imagemap",
            name: screenMatch[1],
            ground,
            hotspots,
            line: curr.line,
          });
          i = nextIdx;
          continue;
        }
      }
      warnings.push(
        `Line ${curr.line}: Skipped unsupported Ren'Py screen "${t}".`,
      );
      i = nextIdx;
      continue;
    }

    const withMatch = t.match(/^with\s+([a-zA-Z0-9_]+)$/);
    if (withMatch) {
      stmts.push({
        kind: "with_fx",
        ...parseWithClause(withMatch[1]),
        line: curr.line,
      });
      i += 1;
      continue;
    }

    const voiceMatch = t.match(/^voice\s+["'](.+?)["']$/);
    if (voiceMatch) {
      stmts.push({ kind: "voice", assetName: voiceMatch[1], line: curr.line });
      i += 1;
      continue;
    }

    const sceneMatch = t.match(
      /^scene\s+([a-zA-Z0-9_ -]+?)(?:\s+with\s+([a-zA-Z0-9_]+))?$/,
    );
    if (sceneMatch) {
      const assetName = sceneMatch[1].trim();
      const prevWasCg = i > 0 && lines[i - 1].text.toLowerCase() === "@cg";
      stmts.push({
        kind: "scene",
        assetName,
        ...parseWithClause(sceneMatch[2]),
        isCg: prevWasCg || /^cg[_\s-]/i.test(assetName),
        line: curr.line,
      });
      i += 1;
      continue;
    }

    if (t.toLowerCase() === "@cg") {
      i += 1;
      continue;
    }

    const showMatch = t.match(
      /^show\s+([a-zA-Z0-9_ -]+?)(?:\s+at\s+(left|center|right))?(?:\s+with\s+.+)?$/i,
    );
    if (showMatch) {
      const rawPos = (showMatch[2] || "CENTER").toUpperCase();
      const position =
        rawPos === "LEFT" || rawPos === "RIGHT" ? rawPos : "CENTER";
      stmts.push({
        kind: "show",
        spriteName: showMatch[1].trim(),
        position,
        line: curr.line,
      });
      i += 1;
      continue;
    }

    const hideMatch = t.match(/^hide\s+([a-zA-Z0-9_ -]+?)(?:\s+with\s+.+)?$/);
    if (hideMatch) {
      stmts.push({
        kind: "hide",
        spriteName: hideMatch[1].trim(),
        line: curr.line,
      });
      i += 1;
      continue;
    }

    const playMatch = t.match(
      /^play\s+(music|sound)\s+["'](.+?)["'](?:\s+(noloop|loop))?/,
    );
    if (playMatch) {
      const channel = playMatch[1] === "music" ? "BGM" : "SFX";
      const loop =
        channel === "BGM" ? playMatch[3] !== "noloop" : playMatch[3] === "loop";
      stmts.push({
        kind: "audio",
        channel,
        action: "PLAY",
        assetName: playMatch[2],
        loop,
        line: curr.line,
      });
      i += 1;
      continue;
    }

    const stopMatch = t.match(/^stop\s+(music|sound)\b/);
    if (stopMatch) {
      stmts.push({
        kind: "audio",
        channel: stopMatch[1] === "music" ? "BGM" : "SFX",
        action: "STOP",
        assetName: null,
        loop: false,
        line: curr.line,
      });
      i += 1;
      continue;
    }

    const jumpMatch = t.match(/^jump\s+([a-zA-Z0-9_]+)$/);
    if (jumpMatch) {
      stmts.push({ kind: "jump", target: jumpMatch[1], line: curr.line });
      i += 1;
      continue;
    }

    const callMatch = t.match(/^call\s+([a-zA-Z0-9_]+)$/);
    if (callMatch) {
      stmts.push({ kind: "call", target: callMatch[1], line: curr.line });
      i += 1;
      continue;
    }

    if (t === "return") {
      stmts.push({ kind: "return", line: curr.line });
      i += 1;
      continue;
    }

    const dlgMatch = t.match(
      /^(?:([a-zA-Z0-9_]+)\s+)?["'](.*)["'](?:\s+with\s+([a-zA-Z0-9_]+))?$/,
    );
    if (dlgMatch) {
      stmts.push({
        kind: "dialogue",
        speakerAlias: dlgMatch[1] ?? null,
        text: dlgMatch[2]
          .replace(/\\"/g, '"')
          .replace(/\\n/g, "\n")
          .replace(/\[([a-zA-Z0-9_]+)\]/g, "{$1}"),
        ...parseWithClause(dlgMatch[3]),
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
