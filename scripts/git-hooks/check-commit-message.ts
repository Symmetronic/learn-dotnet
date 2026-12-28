import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const MAXIMUM_LINE_LENGTH = 100;

const TYPES = [
  "build",
  "chore",
  "ci",
  "docs",
  "feat",
  "fix",
  "perf",
  "refactor",
  "revert",
  "style",
  "test",
] as const;

const HEADER = new RegExp(
  String.raw`^(?:${TYPES.join("|")})(?:\([^()]+\))?!?: (?<summary>\S.*)$`,
  "u",
);

const GENERATED_BY_GIT =
  /^(?:Merge |Revert "|Reapply "|(?:amend|fixup|squash)! )/u;

const VERBOSE_DIFF = /^\S+ -+ >8 -+$.*/msu;

const LINE_THAT_CANNOT_BE_WRAPPED =
  /\bhttps?:\/\/\S|^[\w-]+:\s.*<[^<>\s@]+@[^<>\s@]+>\s*$/u;

function removeGitComments(message: string): string {
  const { status, stdout, stderr } = spawnSync(
    "git",
    ["stripspace", "--strip-comments"],
    { encoding: "utf8", input: message.replace(VERBOSE_DIFF, "") },
  );

  if (status !== 0) {
    throw new Error(`git stripspace failed: ${stderr}`);
  }

  return stdout.trimEnd();
}

function findViolations(message: string): readonly string[] {
  const [header = "", separator = "", ...body] = message.split("\n");
  const summary = HEADER.exec(header)?.groups?.["summary"];

  if (GENERATED_BY_GIT.test(header)) {
    return [];
  }

  if (summary === undefined) {
    return [
      `The first line must have the form "<type>(<optional scope>): <Summary>" with one of the types ${TYPES.join(", ")}.`,
    ];
  }

  const violations = [
    {
      isViolated: /^\p{Ll}/u.test(summary),
      text: "The summary must start with a capital letter.",
    },
    {
      isViolated: summary.endsWith("."),
      text: "The summary must not end with a period.",
    },
    {
      isViolated: header.length > MAXIMUM_LINE_LENGTH,
      text: `The first line must not be longer than ${String(MAXIMUM_LINE_LENGTH)} characters.`,
    },
    {
      isViolated: separator !== "",
      text: "An empty line must follow the first line.",
    },
    {
      isViolated: body.some(
        (line) =>
          line.length > MAXIMUM_LINE_LENGTH &&
          !LINE_THAT_CANNOT_BE_WRAPPED.test(line),
      ),
      text: `Lines must not be longer than ${String(MAXIMUM_LINE_LENGTH)} characters, except for URLs and trailers with an email address.`,
    },
  ];

  return violations
    .filter(({ isViolated }) => isViolated)
    .map(({ text }) => text);
}

const [, , messageFile] = process.argv;

if (messageFile === undefined) {
  throw new Error("Pass the file that contains the commit message.");
}

const violations = findViolations(
  removeGitComments(readFileSync(messageFile, "utf8")),
);

for (const violation of violations) {
  process.stderr.write(`${violation}\n`);
}

process.exitCode = violations.length === 0 ? 0 : 1;
