// The variables and frames of the resolution stack (stack.ts): finding, reading and binding a variable, and the
// running program's own frame. A variable is visible from inner blocks, never outside its program.
import type { Binding, Frame, VarName, VarValue } from "./types.ts";

/** A variable's value, looked up from the innermost block outward, within the running program. */
export function lookup(stack: Frame[], name: VarName): VarValue | undefined {
  return findBinding(stack, name)?.value;
}

/** The binding of `name`, looked up from the innermost block outward, within the running program. */
export function findBinding(stack: Frame[], name: VarName): Binding | undefined {
  for (let i = stack.length - 1; i >= 0; i--) {
    const frame = stack[i]!;
    const found = frame.vars.find((b) => b.name === name);
    if (found) return found;
    if (frame.kind === "program") break;
  }
  return undefined;
}

/** The running program's frame, read through any if or forEach blocks: its `source` and `player`. */
export function programFrame(stack: Frame[]): Extract<Frame, { kind: "program" }> | undefined {
  for (let i = stack.length - 1; i >= 0; i--) {
    const frame = stack[i]!;
    if (frame.kind === "program") return frame;
  }
  return undefined;
}

/** Binds `name` in `frame`, replacing an earlier value with the same name. */
export function bind(frame: Frame, name: VarName, value: VarValue): void {
  const found = frame.vars.find((b) => b.name === name);
  if (found) found.value = value;
  else frame.vars.push({ name, value });
}
