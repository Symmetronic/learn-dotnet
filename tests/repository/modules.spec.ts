import { buildBackendFixture } from "#/utils/dotnet-fixture.ts";
import assert from "node:assert/strict";
import { describe, it } from "node:test";

const PROJECT = "src/Sample/Sample.csproj";

const PROJECT_FILE = `<Project Sdk="Microsoft.NET.Sdk">
  <ItemGroup>
    <FrameworkReference Include="Microsoft.AspNetCore.App" />
  </ItemGroup>
</Project>
`;

const ENTITY_FRAMEWORK_CORE = "Microsoft.EntityFrameworkCore";

const ENTITY_FRAMEWORK_CORE_PROJECT = `stubs/${ENTITY_FRAMEWORK_CORE}/${ENTITY_FRAMEWORK_CORE}.csproj`;

const PROJECT_FILE_WITH_DB_CONTEXT = PROJECT_FILE.replace(
  "  </ItemGroup>",
  `    <ProjectReference Include="../../${ENTITY_FRAMEWORK_CORE_PROJECT}" />
  </ItemGroup>`,
);

const DB_CONTEXT_STUB = `namespace ${ENTITY_FRAMEWORK_CORE};

public class DbContext;
`;

const VALID_MODULE = `using Microsoft.Extensions.DependencyInjection;

namespace Sample;

public static class SampleModule
{
    public static void AddSample(this IServiceCollection services) => services.AddValidation();
}

internal static class Hidden;
`;

const MODULE_WITH_ENDPOINTS = VALID_MODULE.replace(
  "using Microsoft.Extensions",
  "using Microsoft.AspNetCore.Routing;\nusing Microsoft.Extensions",
).replace(
  "services.AddValidation();\n",
  `services.AddValidation();

    public static void MapSample(this IEndpointRouteBuilder endpoints) =>
        ArgumentNullException.ThrowIfNull(endpoints);
`,
);

const MODULE_WITH_WRONG_MAP_METHOD = MODULE_WITH_ENDPOINTS.replace(
  "MapSample",
  "MapEverything",
);

const MODULE_WITH_WRONG_ADD_METHOD = VALID_MODULE.replace(
  "AddSample",
  "AddEverything",
);

const MODULE_WITHOUT_VALIDATION = VALID_MODULE.replace(
  "services.AddValidation()",
  "services.AddOptions()",
);

const MODULE_WITH_INTERFACE = `${VALID_MODULE}
public interface ISample
{
    public SampleResult Find();
}

public sealed record SampleResult(int Count);
`;

const MODULE_WITH_WRONG_NAME = VALID_MODULE.replace(
  "class SampleModule",
  "class SampleFeature",
);

const MODULE_WITH_NESTED_MODULE_TYPE = `namespace Sample;

public static class Outer
{
    public static class SampleModule;
}
`;

const INHERITED_DB_CONTEXTS = `public class BaseContext : DbContext;

public sealed class SampleContext : BaseContext;
`;

const NESTED_DB_CONTEXTS = `public class Outer
{
    public sealed class PublicContext : DbContext;

    protected sealed class ProtectedContext : DbContext;

    internal sealed class InternalContext : DbContext;
}
`;

function buildModule(source: string): ReturnType<typeof buildBackendFixture> {
  return buildBackendFixture(PROJECT, {
    [PROJECT]: PROJECT_FILE,
    "src/Sample/SampleModule.cs": source,
  });
}

function buildModuleWithDbContext(
  types: string,
): ReturnType<typeof buildBackendFixture> {
  return buildBackendFixture(PROJECT, {
    [PROJECT]: PROJECT_FILE_WITH_DB_CONTEXT,
    [ENTITY_FRAMEWORK_CORE_PROJECT]: `<Project Sdk="Microsoft.NET.Sdk" />\n`,
    [`stubs/${ENTITY_FRAMEWORK_CORE}/DbContext.cs`]: DB_CONTEXT_STUB,
    "src/Sample/SampleModule.cs": `using ${ENTITY_FRAMEWORK_CORE};\n${VALID_MODULE}\n${types}`,
  });
}

describe("modules", () => {
  it("may expose only their registration and enable validation", () => {
    const { succeeded, output } = buildModule(VALID_MODULE);

    assert.ok(succeeded, output);
  });

  it("may map endpoints", () => {
    const { succeeded, output } = buildModule(MODULE_WITH_ENDPOINTS);

    assert.ok(succeeded, output);
  });

  it("must name their registration methods after the module", () => {
    assert.match(
      buildModule(MODULE_WITH_WRONG_ADD_METHOD).output,
      /error STD0011:.*AddEverything/u,
    );
    assert.match(
      buildModule(MODULE_WITH_WRONG_MAP_METHOD).output,
      /error STD0011:.*AddSample, MapEverything/u,
    );
  });

  it("may also expose an interface and its result type", () => {
    const { succeeded, output } = buildModule(MODULE_WITH_INTERFACE);

    assert.ok(succeeded, output);
  });

  it("must have a public type named after the module", () => {
    assert.match(
      buildModule(MODULE_WITH_WRONG_NAME).output,
      /error STD0006:.*SampleModule.*found: SampleFeature/u,
    );
    assert.match(
      buildModule(MODULE_WITH_NESTED_MODULE_TYPE).output,
      /error STD0006:.*SampleModule.*found: Outer/u,
    );
  });

  it("may have an internal DbContext", () => {
    const { succeeded, output } = buildModuleWithDbContext(
      "internal sealed class SampleContext : DbContext;\n",
    );

    assert.ok(succeeded, output);
  });

  it("must not expose a DbContext, not even through indirect inheritance", () => {
    const { output } = buildModuleWithDbContext(INHERITED_DB_CONTEXTS);

    assert.match(output, /error STD0015:.*Sample\.BaseContext/u);
    assert.match(output, /error STD0015:.*Sample\.SampleContext/u);
  });

  it("must not expose a nested DbContext", () => {
    const { output } = buildModuleWithDbContext(NESTED_DB_CONTEXTS);

    assert.match(output, /error STD0015:.*Sample\.Outer\.PublicContext/u);
    assert.match(output, /error STD0015:.*Sample\.Outer\.ProtectedContext/u);
    assert.doesNotMatch(output, /error STD0015:.*InternalContext/u);
  });

  it("must enable validation themselves, so that validation is not skipped silently", () => {
    const { output } = buildModule(MODULE_WITHOUT_VALIDATION);

    assert.match(output, /error STD0007:/u);
  });
});
