using System.ComponentModel.DataAnnotations;

namespace Pantry;

internal sealed class PantryOptions
{
    private const int DefaultExpiringSoonDays = 7;

    [Range(1, int.MaxValue)]
    public int ExpiringSoonDays { get; set; } = DefaultExpiringSoonDays;
}
