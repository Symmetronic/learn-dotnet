import { buildBackendFixture } from "#/utils/dotnet-fixture.ts";
import { readRepositoryFile } from "#/utils/repository-files.ts";
import assert from "node:assert/strict";
import { describe, it } from "node:test";

interface Violation {
  readonly description: string;
  readonly rule: string;
  readonly source: string;
}

const PROJECT = "Fixture/Fixture.csproj";

const PROJECT_FILE = `<Project Sdk="Microsoft.NET.Sdk" />
`;

const PROJECT_WITH_MSBUILD_WARNING = `<Project Sdk="Microsoft.NET.Sdk">
  <Target Name="Warn" BeforeTargets="Build">
    <Warning Code="FIXTURE1" Text="A warning" />
  </Target>
</Project>
`;

const UNION = `public sealed record Success;

public sealed record Failure;

public readonly union Outcome(Success, Failure);`;

const VIOLATIONS: readonly Violation[] = [
  {
    description: "unchecked null",
    rule: "CS8602",
    source: `internal static class Sample { public static int Size(string? text) => text.Length; }`,
  },
  {
    description: "the null-forgiving operator",
    rule: "STD0008",
    source: `internal static class Sample { public static int Size(string? text) => text!.Length; }`,
  },
  {
    description: "incomplete switch expressions over a union",
    rule: "CS8509",
    source: `${UNION}

internal static class Sample
{
    public static string Describe(Outcome outcome) =>
        outcome switch
        {
            Success => "success",
        };
}`,
  },
  {
    description: "unused variables",
    rule: "CS0219",
    source: `internal static class Sample { public static void Run() { var unused = 1; } }`,
  },
  {
    description: "calls that are not awaited",
    rule: "CS4014",
    source: `internal static class Sample
{
    public static async Task Run() { Task.Delay(1); await Task.Delay(1); }
}`,
  },
  {
    description: "code that only the highest warning level reports",
    rule: "CS8981",
    source: `internal static class sample;`,
  },
  {
    description: "unused usings",
    rule: "IDE0005",
    source: `using System.Text;

namespace Fixture;

internal static class Sample;`,
  },
  {
    description: "block-scoped namespaces",
    rule: "IDE0161",
    source: `namespace Fixture { internal static class Sample; }`,
  },
  {
    description: "rules that only AnalysisLevel latest-all enables",
    rule: "CA1051",
    source: `public class Sample { public int count; }`,
  },
  {
    description: "comments",
    rule: "STD0001",
    source: `// A comment
internal static class Sample;`,
  },
  {
    description: "documentation comments",
    rule: "STD0001",
    source: `/// <summary>Documentation</summary>
internal static class Sample;`,
  },
  {
    description: "magic numbers",
    rule: "STD0002",
    source: `internal static class Sample { public static int ToCents(int euros) => euros * 100; }`,
  },
  {
    description: "pragmas that disable all warnings",
    rule: "STD0003",
    source: `#pragma warning disable
internal static class Sample;`,
  },
  {
    description: "attributes that suppress the suppression rule",
    rule: "STD0003",
    source: `[System.Diagnostics.CodeAnalysis.SuppressMessage("", "STD0003")]
internal static class Sample;`,
  },
  {
    description: "disabled null checks",
    rule: "STD0003",
    source: `#nullable disable
internal static class Sample;`,
  },
  {
    description: "deeply nested code",
    rule: "STD0004",
    source: `internal static class Sample
{
    public static void Run(bool on)
    {
        if (on) { if (on) { if (on) { if (on) { Run(on); } } } }
    }
}`,
  },
  {
    description: "blocking on an awaiter",
    rule: "STD0009",
    source: `internal static class Sample { public static void Run() => Task.CompletedTask.GetAwaiter().GetResult(); }`,
  },
  {
    description: "nested conditional expressions",
    rule: "STD0005",
    source: `internal static class Sample { public static int Sign(int value) => value > 0 ? 1 : value < 0 ? -1 : 0; }`,
  },
];

const BANNED_EXPRESSIONS = [
  "DateTime.Now",
  "DateTime.UtcNow",
  "DateTime.Today",
  "DateTimeOffset.Now",
  "DateTimeOffset.UtcNow",
  "Task.CompletedTask.Wait()",
  "Task.CompletedTask.Wait(1)",
  "Task.CompletedTask.Wait(1, token)",
  "Task.CompletedTask.Wait(token)",
  "Task.CompletedTask.Wait(TimeSpan.Zero)",
  "Task.CompletedTask.Wait(TimeSpan.Zero, token)",
  "Task.WaitAll([Task.CompletedTask])",
  "Task.WaitAll([Task.CompletedTask], 1)",
  "Task.WaitAll([Task.CompletedTask], 1, token)",
  "Task.WaitAll([Task.CompletedTask], token)",
  "Task.WaitAll([Task.CompletedTask], TimeSpan.Zero)",
  "Task.WaitAll(new List<Task>(), token)",
  "Task.WaitAll(Task.CompletedTask)",
  "Task.WaitAny([Task.CompletedTask])",
  "Task.WaitAny([Task.CompletedTask], 1)",
  "Task.WaitAny([Task.CompletedTask], 1, token)",
  "Task.WaitAny([Task.CompletedTask], token)",
  "Task.WaitAny([Task.CompletedTask], TimeSpan.Zero)",
  "Task.FromResult(1).Result",
  "ValueTask.FromResult(1).Result",
  "Thread.Sleep(1)",
  "Thread.Sleep(TimeSpan.Zero)",
  "Console.Out",
  `context.Set<object>().FromSqlRaw("")`,
  `context.Database.SqlQueryRaw<int>("")`,
  `context.Database.ExecuteSqlRaw("", "")`,
  `context.Database.ExecuteSqlRaw("", new List<object>())`,
  `context.Database.ExecuteSqlRawAsync("", "")`,
  `context.Database.ExecuteSqlRawAsync("", token)`,
  `context.Database.ExecuteSqlRawAsync("", new List<object>(), token)`,
] as const;

const ENTITY_FRAMEWORK_STAND_IN = `namespace Microsoft.EntityFrameworkCore.Infrastructure
{
    public class DatabaseFacade;
}

namespace Microsoft.EntityFrameworkCore
{
    using Microsoft.EntityFrameworkCore.Infrastructure;

    public class DbSet<TEntity>;

    public class DbContext
    {
        public DatabaseFacade Database { get; } = new();

        public DbSet<TEntity> Set<TEntity>() => new();
    }

    public static class RelationalQueryableExtensions
    {
        public static IQueryable<TEntity> FromSqlRaw<TEntity>(this DbSet<TEntity> source, string sql, params object[] parameters) =>
            throw new NotSupportedException();
    }

    public static class RelationalDatabaseFacadeExtensions
    {
        public static IQueryable<TResult> SqlQueryRaw<TResult>(this DatabaseFacade database, string sql, params object[] parameters) =>
            throw new NotSupportedException();

        public static int ExecuteSqlRaw(this DatabaseFacade database, string sql, params object[] parameters) =>
            throw new NotSupportedException();

        public static int ExecuteSqlRaw(this DatabaseFacade database, string sql, IEnumerable<object> parameters) =>
            throw new NotSupportedException();

        public static Task<int> ExecuteSqlRawAsync(this DatabaseFacade database, string sql, params object[] parameters) =>
            throw new NotSupportedException();

        public static Task<int> ExecuteSqlRawAsync(this DatabaseFacade database, string sql, CancellationToken token) =>
            throw new NotSupportedException();

        public static Task<int> ExecuteSqlRawAsync(this DatabaseFacade database, string sql, IEnumerable<object> parameters, CancellationToken token) =>
            throw new NotSupportedException();
    }
}
`;

const CLEAN_SOURCE = `namespace Fixture;

public static class Sample
{
    private const int CentsPerEuro = 100;

    public static int ToCents(int euros) => euros * CentsPerEuro;

    public static int Size(string? text) => text?.Length ?? 0;

    public static string Describe(Outcome outcome) =>
        outcome switch
        {
            Success => "success",
            Failure => "failure",
        };
}
`;

const MIGRATION_SOURCE = `// Generated
namespace Fixture.Migrations
{
    internal static class Initial { public static int Length => 256; }
}
`;

function violationFile(index: number): string {
  return `Violation${String(index)}.cs`;
}

function bannedFile(index: number): string {
  return `Banned${String(index)}.cs`;
}

function inOwnNamespace(source: string, index: number): string {
  return /^(?:namespace|using) /u.test(source)
    ? source.replace("namespace Fixture", `namespace Fixture.V${String(index)}`)
    : source.replace(
        /^(?<directives>(?:(?:#|\/\/ ).*\n)*)/u,
        `$<directives>namespace Fixture.V${String(index)};\n\n`,
      );
}

function useBannedExpression(expression: string, index: number): string {
  const statement =
    /^(?:Thread|(?:Value)?Task\.(?:CompletedTask|WaitAll))/u.test(expression)
      ? expression
      : `_ = ${expression}`;

  return `using Microsoft.EntityFrameworkCore;

namespace Fixture;

internal static class Banned${String(index)}
{
    public static void Run(DbContext context, CancellationToken token)
    {
        ${statement};
    }
}
`;
}

describe(".NET build", () => {
  const violations = buildBackendFixture(PROJECT, {
    [PROJECT]: PROJECT_FILE,
    "Fixture/EntityFrameworkStandIn.cs": ENTITY_FRAMEWORK_STAND_IN,
    ...Object.fromEntries(
      VIOLATIONS.map(({ source }, index) => [
        `Fixture/${violationFile(index)}`,
        inOwnNamespace(source, index),
      ]),
    ),
    ...Object.fromEntries(
      BANNED_EXPRESSIONS.map((expression, index) => [
        `Fixture/${bannedFile(index)}`,
        useBannedExpression(expression, index),
      ]),
    ),
  });

  it("accepts clean code, complete switches over a union and generated migrations", () => {
    const { succeeded, output } = buildBackendFixture(PROJECT, {
      [PROJECT]: PROJECT_FILE,
      "Fixture/Success.cs": `namespace Fixture;\n\n${UNION}\n`,
      "Fixture/Sample.cs": CLEAN_SOURCE,
      "Fixture/Migrations/Initial.cs": MIGRATION_SOURCE,
    });

    assert.ok(succeeded, output);
  });

  for (const [index, { description, rule }] of VIOLATIONS.entries()) {
    it(`rejects ${description}`, () => {
      const errors = violations.errorsIn(violationFile(index));

      assert.ok(errors.includes(rule), `${rule} missing in ${errors.join()}`);
    });
  }

  for (const [index, expression] of BANNED_EXPRESSIONS.entries()) {
    it(`rejects ${expression}`, () => {
      const errors = violations.errorsIn(bannedFile(index));

      assert.ok(errors.includes("STD0010"), errors.join());
    });
  }

  it("rejects every banned symbol, so that no entry in BannedSymbols.txt is misspelled", () => {
    const bannedSymbols = readRepositoryFile("backend/BannedSymbols.txt")
      .split("\n")
      .filter((line) => line !== "");

    assert.equal(bannedSymbols.length, BANNED_EXPRESSIONS.length);
  });

  it("rejects MSBuild warnings", () => {
    const { succeeded, output } = buildBackendFixture(PROJECT, {
      [PROJECT]: PROJECT_WITH_MSBUILD_WARNING,
    });

    assert.ok(!succeeded);
    assert.match(output, /error FIXTURE1/u);
  });
});
