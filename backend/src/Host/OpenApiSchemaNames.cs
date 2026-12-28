using System.Collections.Concurrent;
using System.Text.Json.Serialization.Metadata;
using Microsoft.AspNetCore.OpenApi;

namespace Host;

internal sealed class OpenApiSchemaNames
{
    private readonly ConcurrentDictionary<string, Type> _typesByName = new(StringComparer.Ordinal);

    public string? CreateUniqueName(JsonTypeInfo typeInfo)
    {
        if (OpenApiOptions.CreateDefaultSchemaReferenceId(typeInfo) is not { } name)
        {
            return null;
        }
        var type = Nullable.GetUnderlyingType(typeInfo.Type) ?? typeInfo.Type;
        var typeWithSameName = _typesByName.GetOrAdd(name, type);
        return typeWithSameName == type
            ? name
            : throw new InvalidOperationException(
                $"{type} and {typeWithSameName} have the same name in the OpenAPI description, so one would overwrite the other. Rename one of them, e.g. after its use case."
            );
    }
}
