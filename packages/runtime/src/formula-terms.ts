/** The variables that a formula term label joins with `:`. */
export function formulaTermComponents(term: string): readonly string[] {
  if (!term.includes(":")) return [term.trim()];
  // A colon in a call, an index, a quoted name or `::` joins no variables.
  const components: string[] = [];
  let start = 0;
  let depth = 0;
  let quote: string | undefined;
  for (let index = 0; index < term.length; index += 1) {
    const character = term[index]!;
    if (quote !== undefined) {
      if (character === "\\") index += 1;
      else if (character === quote) quote = undefined;
    } else if (character === "`" || character === '"' || character === "'") quote = character;
    else if ("([{".includes(character)) depth += 1;
    else if (")]}".includes(character)) depth -= 1;
    else if (character === ":" && term[index + 1] === ":") {
      while (term[index + 1] === ":") index += 1;
    } else if (character === ":" && depth === 0) {
      components.push(term.slice(start, index).trim());
      start = index + 1;
    }
  }
  components.push(term.slice(start).trim());
  return components;
}
