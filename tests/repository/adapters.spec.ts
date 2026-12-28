import { buildBackendFixture } from "#/utils/dotnet-fixture.ts";
import assert from "node:assert/strict";
import { describe, it } from "node:test";

const PROJECT = "src/Adapters/Sample/Sample.csproj";

const PROJECT_FILE = `<Project Sdk="Microsoft.NET.Sdk">
  <ItemGroup>
    <FrameworkReference Include="Microsoft.AspNetCore.App" />
  </ItemGroup>
</Project>
`;

const VALID_ADAPTER = `using Microsoft.Extensions.DependencyInjection;

namespace Adapters;

public sealed class Sample
{
    public static int Answer => 1;
}

public static class SampleAdapter
{
    public static IServiceCollection AddSample(this IServiceCollection services) =>
        services.AddSingleton<Sample>();
}

internal static class Hidden;
`;

const ADAPTER_WITH_SECOND_PUBLIC_TYPE = VALID_ADAPTER.replace(
  "internal static class Hidden",
  "public static class Exposed",
);

const ADAPTER_WITH_WRONG_NAME = VALID_ADAPTER.replace(
  "class SampleAdapter",
  "class SampleRegistration",
);

const ADAPTER_WITH_WRONG_ADD_METHOD = VALID_ADAPTER.replace(
  "AddSample",
  "AddEverything",
);

const ADAPTER_WITH_SECOND_METHOD = VALID_ADAPTER.replace(
  "services.AddSingleton<Sample>();\n",
  `services.AddSingleton<Sample>();

    public static int Count() => 1;
`,
);

function buildAdapter(source: string): ReturnType<typeof buildBackendFixture> {
  return buildBackendFixture(PROJECT, {
    [PROJECT]: PROJECT_FILE,
    "src/Adapters/Sample/Sample.cs": source,
  });
}

describe("adapters", () => {
  it("may expose their type and its registration", () => {
    const { succeeded, output } = buildAdapter(VALID_ADAPTER);

    assert.ok(succeeded, output);
  });

  it("must not expose a third public type", () => {
    const { output } = buildAdapter(ADAPTER_WITH_SECOND_PUBLIC_TYPE);

    assert.match(output, /error STD0013:.*Exposed, Sample, SampleAdapter/u);
  });

  it("must name their registration after the adapter", () => {
    const { output } = buildAdapter(ADAPTER_WITH_WRONG_NAME);

    assert.match(output, /error STD0013:.*Sample, SampleRegistration/u);
  });

  it("must name their registration method after the adapter", () => {
    const { output } = buildAdapter(ADAPTER_WITH_WRONG_ADD_METHOD);

    assert.match(output, /error STD0014:.*AddEverything/u);
  });

  it("must offer nothing but the registration method", () => {
    const { output } = buildAdapter(ADAPTER_WITH_SECOND_METHOD);

    assert.match(output, /error STD0014:.*AddSample, Count/u);
  });
});
