namespace Pantry;

internal sealed record ProductName
{
    public const int MaxLength = 100;

    public ProductName(string value)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(value);
        ArgumentOutOfRangeException.ThrowIfGreaterThan(value.Length, MaxLength, nameof(value));
        Value = value;
    }

    public string Value { get; }
}
