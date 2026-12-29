import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const require = createRequire(import.meta.url);

function run(command: string, args: string[], cwd: string): string {
  return execFileSync(command, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

describe("CommonJS type declarations", () => {
  it("ships the declaration file referenced by exports[\".\"].require.types", () => {
    run("npm", ["run", "build"], root);

    const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
    const typesPath: string = pkg.exports["."].require.types;
    expect(typesPath).toBeTruthy();
    expect(existsSync(join(root, typesPath))).toBe(true);
  }, 120000);

  it("resolves types for a CommonJS TypeScript consumer using nodenext", () => {
    run("npm", ["run", "build"], root);

    const work = mkdtempSync(join(tmpdir(), "to-markdown-cjs-types-"));
    try {
      const tarball = run("npm", ["pack", "--silent", "--pack-destination", work], root).trim().split("\n").pop()!;
      const consumer = join(work, "consumer");
      mkdirSync(consumer);
      writeFileSync(
        join(consumer, "package.json"),
        JSON.stringify({ name: "consumer", private: true, type: "commonjs" }),
      );
      run("npm", ["install", "--no-audit", "--no-fund", "--ignore-scripts", join(work, tarball)], consumer);

      writeFileSync(
        join(consumer, "tsconfig.json"),
        JSON.stringify({
          compilerOptions: {
            module: "nodenext",
            moduleResolution: "nodenext",
            strict: true,
            noEmit: true,
            skipLibCheck: true,
            types: [],
          },
          include: ["index.ts"],
        }),
      );
      writeFileSync(
        join(consumer, "index.ts"),
        [
          'import { convertToMarkdown } from "@cognipeer/to-markdown";',
          "const check: typeof convertToMarkdown = convertToMarkdown;",
          "export default check;",
          "",
        ].join("\n"),
      );

      const tsc = require.resolve("typescript/bin/tsc");
      let output = "";
      let failed = false;
      try {
        output = run(process.execPath, [tsc, "-p", consumer], consumer);
      } catch (err: any) {
        failed = true;
        output = String(err.stdout ?? "") + String(err.stderr ?? "");
      }
      expect(output).not.toMatch(/TS7016/);
      expect(failed, output).toBe(false);
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  }, 120000);
});
