import ts from "typescript";

// These are audit leads. A marker may represent a valid language error or an internal
// placeholder. Only a behavioral probe and review can settle the corresponding obligation.
export function unsupportedSites(file, source) {
  if (!/NRU|unsupported|invalidUrlUtf8|not (?:yet )?(?:supported|implemented)/i.test(source))
    return [];
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest);
  if (tree.parseDiagnostics.length) throw new Error("Cannot scan malformed source: " + file);
  const sites = [];
  const names = new Map();
  for (const statement of tree.statements) {
    if (!ts.isImportDeclaration(statement)) continue;
    const bindings = statement.importClause?.namedBindings;
    if (!bindings || !ts.isNamedImports(bindings)) continue;
    for (const item of bindings.elements)
      if (item.propertyName) names.set(item.name.text, item.propertyName.text);
  }

  function nameOf(node) {
    if (ts.isIdentifier(node)) return names.get(node.text) ?? node.text;
    if (ts.isPropertyAccessExpression(node)) return node.name.text;
    return undefined;
  }

  function classify(node) {
    if (ts.isNewExpression(node)) {
      const name = nameOf(node.expression);
      const code = node.arguments?.[0];
      if (code && ts.isStringLiteralLike(code) && /^NRU\d+$/.test(code.text)) return code.text;
      if (name === "RUnsupportedFeatureError") return "dynamic";
      if (name?.endsWith("Error") && node.arguments?.some(messageMentionsLimit))
        return "diagnostic";
    }
    if (ts.isCallExpression(node)) {
      const name = nameOf(node.expression);
      if (name === "unsupported" || name === "invalidUrlUtf8") return "helper";
    }
    if (
      ts.isPropertyAssignment(node) &&
      (ts.isIdentifier(node.name) || ts.isStringLiteralLike(node.name)) &&
      node.name.text === "kind" &&
      ts.isStringLiteralLike(node.initializer) &&
      node.initializer.text === "UnsupportedExpression"
    )
      return "expression";
    return undefined;
  }

  function visit(node, operation) {
    if (
      (ts.isFunctionLike(node) ||
        (!operation && (ts.isVariableDeclaration(node) || ts.isPropertyDeclaration(node)))) &&
      node.name
    )
      operation = node.name.getText(tree);
    const code = classify(node);
    if (code) {
      const { line, character } = tree.getLineAndCharacterOfPosition(node.getStart(tree));
      sites.push({
        code,
        operation: operation ?? "<module>",
        location: file + ":" + (line + 1) + ":" + (character + 1),
      });
    }
    ts.forEachChild(node, (child) => visit(child, operation));
  }
  visit(tree);
  return sites;
}

function messageMentionsLimit(arg) {
  const pattern = /\b(?:unsupported|not (?:yet )?(?:supported|implemented))\b/i;
  if (ts.isStringLiteralLike(arg)) return pattern.test(arg.text);
  return (
    ts.isTemplateExpression(arg) &&
    (pattern.test(arg.head.text) ||
      arg.templateSpans.some((span) => pattern.test(span.literal.text)))
  );
}

// Validate declared groups against the scan, resolving them to the current line and column.
// Moving a function preserves its routing. Added and removed sites require explicit reconciliation.
export function mapLimitations(sites, declarations) {
  const rules = new Map();
  for (const { task, review, sites: entries } of declarations) {
    if (!/^M[4-8]\//.test(task) || !review?.trim() || !entries?.length)
      throw new Error("Invalid limitation review group");
    for (const entry of entries) {
      const [module, operation, code, count] = entry;
      const key = JSON.stringify([module, operation, code]);
      if (entry.length !== 4 || !Number.isSafeInteger(count) || count < 1 || rules.has(key))
        throw new Error("Invalid or duplicate limitation rule " + key);
      rules.set(key, { task, review, remaining: count });
    }
  }
  const limits = new Map();
  const seen = new Set();
  for (const { code, operation, location } of sites) {
    const module = /^packages\/([^/]+)\/src\/(.+)\.ts:\d+:\d+$/.exec(location);
    if (!module || seen.has(location)) throw new Error("Invalid limitation location " + location);
    seen.add(location);
    const key = JSON.stringify([module[1] + "/" + module[2], operation, code]);
    const rule = rules.get(key);
    if (!rule?.remaining)
      throw new Error(
        "Unmapped limitation " +
          key +
          " at " +
          location +
          ". Update compatibility/limitation-mapping.json.",
      );
    rule.remaining--;
    if (!limits.has(code)) limits.set(code, { locations: [], requiredMapping: {}, reviews: {} });
    const group = limits.get(code);
    group.locations.push(location);
    group.requiredMapping[location] = rule.task;
    group.reviews[location] = { operation, review: rule.review };
  }
  for (const [key, rule] of rules)
    if (rule.remaining)
      throw new Error(
        "Stale limitation rule " + key + ". Update compatibility/limitation-mapping.json.",
      );
  return limits;
}
