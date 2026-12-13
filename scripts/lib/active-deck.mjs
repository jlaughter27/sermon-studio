/**
 * Shared Active-Deck AST Resolver & Binary Locator for Sermon Studio CLI Tools
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import ts from "typescript";

export const STUDIO_ROOT = path.resolve(import.meta.dirname, "../..");

export function resolveBin(name) {
  const dirs = [
    path.dirname(process.execPath),
    "/opt/homebrew/bin",
    "/usr/local/bin",
    path.join(os.homedir(), ".local/bin"),
    ...(process.env.PATH ?? "").split(":"),
  ];
  for (const d of dirs) {
    if (!d) continue;
    const candidate = path.join(d, name);
    if (fs.existsSync(candidate)) return candidate;
  }
  return name;
}

export function resolveDeckFileArg(arg) {
  if (!arg) return null;
  const candidates = [
    path.resolve(STUDIO_ROOT, arg),
    path.resolve(STUDIO_ROOT, `src/decks/${arg}.deck.ts`),
    path.resolve(STUDIO_ROOT, `src/decks/${arg}.ts`),
    path.resolve(STUDIO_ROOT, `${arg}.ts`),
  ];
  return candidates.find((p) => fs.existsSync(p)) ?? null;
}

/**
 * Parses a `.deck.ts` file with TypeScript's compiler AST (`ts.createSourceFile`)
 * to extract exported deck constant name, `deckId`, `defaultTheme`, and every slide's
 * structured string/number/object fields without executing untrusted code or regexes.
 */
export function parseDeckAst(deckFullPath) {
  const code = fs.readFileSync(deckFullPath, "utf8");
  const sf = ts.createSourceFile(deckFullPath, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);

  let exportName = null;
  let deckObjNode = null;

  function unwrapExpr(node) {
    while (
      node &&
      (ts.isParenthesizedExpression(node) ||
        ts.isAsExpression(node) ||
        ts.isSatisfiesExpression(node) ||
        (ts.isCallExpression(node) && node.arguments.length === 1))
    ) {
      node = ts.isCallExpression(node) ? node.arguments[0] : node.expression;
    }
    return node;
  }

  for (const stmt of sf.statements) {
    if (ts.isVariableStatement(stmt)) {
      const isExported = stmt.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
      if (!isExported) continue;
      for (const decl of stmt.declarationList.declarations) {
        if (ts.isIdentifier(decl.name) && decl.initializer) {
          const unwrapped = unwrapExpr(decl.initializer);
          if (unwrapped && ts.isObjectLiteralExpression(unwrapped)) {
            exportName = decl.name.text;
            deckObjNode = unwrapped;
            break;
          }
        }
      }
    }
  }

  function extractLiteral(node) {
    const n = unwrapExpr(node);
    if (!n) return undefined;
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return n.text;
    if (ts.isNumericLiteral(n)) return Number(n.text);
    if (n.kind === ts.SyntaxKind.TrueKeyword) return true;
    if (n.kind === ts.SyntaxKind.FalseKeyword) return false;
    if (ts.isArrayLiteralExpression(n)) return n.elements.map(extractLiteral);
    if (ts.isObjectLiteralExpression(n)) {
      const out = {};
      for (const prop of n.properties) {
        if (ts.isPropertyAssignment(prop)) {
          const key = ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) ? prop.name.text : null;
          if (key) out[key] = extractLiteral(prop.initializer);
        }
      }
      return out;
    }
    return undefined;
  }

  const parsed = deckObjNode ? extractLiteral(deckObjNode) ?? {} : {};
  return {
    exportName,
    deckId: parsed.deckId ?? path.basename(deckFullPath, ".deck.ts"),
    defaultTheme: parsed.defaultTheme ?? "advent-2026",
    slides: Array.isArray(parsed.slides) ? parsed.slides.filter(Boolean) : [],
    sourceFile: sf,
    rawCode: code,
  };
}

export function getActiveDeckInfo() {
  const activeBarrel = path.join(STUDIO_ROOT, "src/activeDeck.ts");
  let deckFullPath = path.join(STUDIO_ROOT, "src/decks/advent-week2-peace-demo.deck.ts");
  if (fs.existsSync(activeBarrel)) {
    const txt = fs.readFileSync(activeBarrel, "utf8");
    const m = txt.match(/from\s+["']([^"']+)["']/);
    if (m) {
      const resolved = resolveDeckFileArg(path.join("src", m[1]));
      if (resolved) deckFullPath = resolved;
    }
  }
  const ast = parseDeckAst(deckFullPath);
  return {
    deckFullPath,
    deckRelPath: path.relative(STUDIO_ROOT, deckFullPath).replace(/\\/g, "/"),
    ...ast,
    slideIds: ast.slides.map((s) => s.id).filter(Boolean),
  };
}
