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

const MODULE_WITH_SECOND_PUBLIC_TYPE = VALID_MODULE.replace(
  "internal static class Hidden",
  "public static class Exposed",
);

const MODULE_WITH_WRONG_NAME = VALID_MODULE.replace(
  "class SampleModule",
  "class SampleFeature",
);

function buildModule(source: string): ReturnType<typeof buildBackendFixture> {
  return buildBackendFixture(PROJECT, {
    [PROJECT]: PROJECT_FILE,
    "src/Sample/SampleModule.cs": source,
  });
}

describe("modules", () => {
  it("may expose one public type and enable validation", () => {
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

  it("must not expose a second public type", () => {
    const { output } = buildModule(MODULE_WITH_SECOND_PUBLIC_TYPE);

    assert.match(output, /error STD0006:.*Exposed, SampleModule/u);
  });

  it("must name their public type after the module", () => {
    const { output } = buildModule(MODULE_WITH_WRONG_NAME);

    assert.match(output, /error STD0006:.*SampleModule.*SampleFeature/u);
  });

  it("must enable validation themselves, so that validation is not skipped silently", () => {
    const { output } = buildModule(MODULE_WITHOUT_VALIDATION);

    assert.match(output, /error STD0007:/u);
  });
});
