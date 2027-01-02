namespace Pantry;

internal sealed class Batch(int amount)
{
    public BatchId Id { get; } = new(Guid.CreateVersion7());

    public int Amount { get; private set; } = amount;

    public int Take(int quantity)
    {
        var withdrawalAmount = Math.Min(Amount, quantity);
        Amount -= withdrawalAmount;
        return withdrawalAmount;
    }
}
