namespace Pantry;

internal sealed class Product(string name, Guid householdId)
{
    public const int NameMaxLength = 100;

    public Guid Id { get; } = Guid.CreateVersion7();

    public string Name { get; } = name;

    public Guid HouseholdId { get; } = householdId;

    private readonly List<Batch> _batches = [];

    public IReadOnlyCollection<Batch> Batches => _batches;

    private int TotalAmount() => _batches.Sum(batch => batch.Amount);

    public void AddBatch(int amount)
    {
        var batch = new Batch(amount);
        _batches.Add(batch);
    }

    public WithdrawalResult Withdraw(int quantity)
    {
        var available = TotalAmount();

        if (available < quantity)
        {
            return new NotEnoughStock(available);
        }

        var remainingQuantity = quantity;

        foreach (var batch in _batches)
        {
            if (remainingQuantity == 0)
            {
                break;
            }

            var withdrawalAmount = batch.Take(remainingQuantity);
            remainingQuantity -= withdrawalAmount;
        }

        var remaining = TotalAmount();

        return new Withdrawn(remaining);
    }
}

internal sealed record Withdrawn(int Remaining);

internal sealed record NotEnoughStock(int Available);

internal readonly union WithdrawalResult(Withdrawn, NotEnoughStock);
