import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CoachingPanel } from "./CoachingPanel.tsx";

const html = (props: Parameters<typeof CoachingPanel>[0]): string => renderToString(<CoachingPanel {...props} />);

describe("the coaching panel (#641)", () => {
  it("shows the chapter's title and the coach's words in a status region", () => {
    const out = html({ text: "Play a card.", title: "Your first turn", style: "coach" });
    expect(out).toContain('role="status"');
    expect(out).toContain("Your first turn");
    expect(out).toContain("Play a card.");
    expect(out.indexOf("Your first turn")).toBeLessThan(out.indexOf("Play a card."));
  });

  it("marks a coach step and a hint differently", () => {
    expect(html({ text: "Play a card.", title: "C", style: "coach" })).toContain("coaching-coach");
    const hint = html({ text: "A hint.", title: "C", style: "hint" });
    expect(hint).toContain("coaching-hint");
    expect(hint).not.toContain("coaching-coach");
  });

  it("keeps the chapter's title between steps, when the coach says nothing", () => {
    const out = html({ text: null, title: "Your first turn", style: null });
    expect(out).toContain("Your first turn");
    expect(out).not.toContain("coaching-text");
  });

  it("draws nothing once there is neither a title nor words (the coaching is over)", () => {
    expect(html({ text: null, title: null, style: null })).toBe("");
  });
});

describe("the box's number and the fuller words (owner, 24 Dec 2026)", () => {
  it("counts the box beside its title, and shows no count without one", () => {
    const out = html({ text: "Place.", title: "Placing", box: { number: 3, of: 9 }, style: "coach" });
    expect(out).toContain('<span class="coaching-title">Placing</span><span class="coaching-box"> 3 of 9</span>');
    expect(html({ text: "Place.", title: "Tip", style: "hint" })).not.toContain("coaching-box");
  });

  it("shows the fuller words after the short ones, a paragraph for each, inside the status region", () => {
    const out = html({ text: "Place.", title: "Placing", style: "coach", why: "One.\n\nTwo." });
    expect(out.indexOf("Place.")).toBeLessThan(out.indexOf("One."));
    expect(out).toContain("<p>One.</p><p>Two.</p>");
    expect(out.indexOf('role="status"')).toBeLessThan(out.indexOf("One."));
    expect(html({ text: "Place.", title: "Placing", style: "coach" })).not.toContain("coaching-why");
  });
});
