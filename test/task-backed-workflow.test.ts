import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const readSkill = (name: string) =>
  readFileSync(join(import.meta.dir, "..", "skills", name, "SKILL.md"), "utf8");
const readBoard = (name: string) =>
  readFileSync(join(import.meta.dir, "..", "skills", name, "references", "board.md"), "utf8");

describe("task-backed workflow ownership", () => {
  test("rejects execution-only Goal creation and task auto-completion", () => {
    const goal = readSkill("control-room-goals");
    expect(goal).not.toContain("Execution starts or user confirms the draft");
    expect(goal).not.toContain("unless work starts");
    expect(goal).toContain("Only apply after explicit confirmation");
    expect(goal).toContain("Do not introduce a separate Goal for ordinary task execution or planning merely because the work has several steps or a DoD");
    expect(goal).toContain("Neither Goal completion nor completed Todos automatically closes a task or verifies a human gate");
    expect(goal).toContain("Do not clear or migrate an existing Goal");
  });

  test("recap reads task context without mutating the board", () => {
    const recap = readSkill("recap");
    expect(readBoard("recap")).toContain("show ID");
    expect(readBoard("recap")).toContain("list --archived");
    expect(recap).toContain("current repo/runtime truth");
    expect(recap).toContain("change status during orientation");
    expect(recap).toContain("intentionally skipped task read");
  });

  test("orientation and handoff require an existing store", () => {
    for (const name of ["recap", "forward"]) {
      expect(readSkill(name)).toContain("(references/board.md)");
      const board = readBoard(name);
      expect(board).toContain("`props.store` override");
      expect(board).toContain("Before any helper invocation with `--store`");
      expect(board).toContain("exists as a regular file");
      expect(board).toContain("stop");
    }
  });

  test("handoff preserves the task brief and human acceptance boundary", () => {
    const forward = readSkill("forward");
    expect(forward).toContain("Keep\nthe task authoritative");
    expect(forward).toContain("Do not silently rewrite human decisions");
    expect(forward).toContain("Do not mark done without human acceptance");
    expect(forward).toContain("does not transfer data to another machine");
    expect(forward).toContain(
      "replace the copied Pending and Next Session lists",
    );
  });
});
