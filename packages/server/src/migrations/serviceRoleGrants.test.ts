// Every table grants the server (service_role) its access in a migration, since a new hosted Supabase project gives a
// new table to no API role by itself. Read from the migrations' text, so a new table without its grant fails here
// before any stack runs; the local stack has the same strict default (supabase/config.toml, auto_expose_new_tables),
// so every other stack test then proves the grants are enough. Players' grants are listed too: nothing may widen them.
import { describe, expect, it } from "vitest";
import { sqlCode } from "../test/sqlCode.ts";

const FILES = import.meta.glob(["../../supabase/migrations/*.sql"], { query: "?raw", import: "default", eager: true });
/** Every migration in order, without its comments, lower-cased and with single spaces. */
const SQL = Object.keys(FILES)
  .toSorted()
  .map((path) => sqlCode(FILES[path]!))
  .join("\n")
  .toLowerCase()
  .replace(/\s+/g, " ");

const TABLES = [...SQL.matchAll(/create table (?:if not exists )?public\.(\w+)/g)].map((m) => m[1]!);

/** The privileges each role is granted on each table: "<table> <role>" to a sorted list. */
const GRANTS = new Map<string, string[]>();
for (const [, privileges, on, to] of SQL.matchAll(
  /\bgrant ([\w, ]+?) on (?:table )?(public\.[\w., ]+?) to ([\w, ]+?);/g,
)) {
  for (const table of on!.split(",").map((name) => name.trim().replace("public.", "")))
    for (const role of to!.split(",").map((name) => name.trim())) {
      const key = `${table} ${role}`;
      const all = new Set([...(GRANTS.get(key) ?? []), ...privileges!.split(",").map((name) => name.trim())]);
      GRANTS.set(key, [...all].toSorted());
    }
}

describe("table access written in the migrations", () => {
  it("finds the tables", () => {
    expect(TABLES).toContain("match");
    expect(new Set(TABLES).size).toBe(16);
  });

  it.each(TABLES)("%s: the server may select, insert, update and delete", (table) => {
    expect(GRANTS.get(`${table} service_role`)).toEqual(["delete", "insert", "select", "update"]);
  });

  it("players may only read, and only these tables", () => {
    const players = [...GRANTS].filter(([key]) => !key.endsWith(" service_role"));
    expect(Object.fromEntries(players)).toEqual({
      "match anon": ["select"],
      "match authenticated": ["select"],
      "match_view anon": ["select"],
      "match_view authenticated": ["select"],
      "match_event anon": ["select"],
      "match_event authenticated": ["select"],
      "entitlement authenticated": ["select"],
      "rating anon": ["select"],
      "rating authenticated": ["select"],
      "seek authenticated": ["select"],
      "rating_change anon": ["select"],
      "rating_change authenticated": ["select"],
    });
  });

  it("no table counts with a sequence, which would need a grant of its own", () => {
    expect(SQL).not.toMatch(/\b(big|small)?serial\b|generated (always|by default) as identity|create sequence/);
  });
});
