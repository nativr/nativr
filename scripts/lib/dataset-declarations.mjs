import ts from "typescript";

// Read declarations from source so clean checkouts and built worktrees agree.
export function datasetDeclarations(source) {
  const file = ts.createSourceFile("core-packages.ts", source, ts.ScriptTarget.Latest);
  const declaration = file.statements
    .filter(ts.isVariableStatement)
    .flatMap((s) => s.declarationList.declarations)
    .find((d) => ts.isIdentifier(d.name) && d.name.text === "datasetsPackage");
  function frozen(node) {
    if (
      !node ||
      !ts.isCallExpression(node) ||
      node.expression.getText(file) !== "Object.freeze" ||
      node.arguments.length !== 1
    )
      throw new Error("Expected a frozen datasets declaration");
    return node.arguments[0];
  }
  const pkg = frozen(declaration?.initializer);
  function strings(key) {
    const property = pkg.properties.find(
      (p) => ts.isPropertyAssignment(p) && p.name.getText(file) === key,
    );
    const array = frozen(property?.initializer);
    if (!ts.isArrayLiteralExpression(array) || !array.elements.every(ts.isStringLiteral))
      throw new Error("Expected literal dataset names for " + key);
    return new Set(array.elements.map((e) => e.text));
  }
  return { objects: strings("exports"), topics: strings("autoloadData") };
}
