/** A migration's text without its `--` comments, for checks on what it does and not on what it says. */
export const sqlCode = (sql: string): string =>
  sql
    .split("\n")
    .map((line) => {
      const comment = line.indexOf("--");
      return comment === -1 ? line : line.slice(0, comment);
    })
    .join("\n");
