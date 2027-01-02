using Households;

namespace Pantry;

internal sealed class Product(ProductName name, HouseholdId householdId)
{
    public ProductId Id { get; } = new(Guid.CreateVersion7());

    public ProductName Name { get; } = name;

    public HouseholdId HouseholdId { get; } = householdId;

    private readonly List<Batch> _batches = [];

    public IReadOnlyCollection<Batch> Batches => _batches;

    private int TotalAmount() => _batches.Sum(batch => batch.Amount);

    public void AddBatch(Quantity quantity)
    {
        var batch = new Batch(quantity.Value);
        _batches.Add(batch);
    }

    public WithdrawalResult Withdraw(Quantity quantity)
    {
        var available = TotalAmount();

        if (available < quantity.Value)
        {
            return new NotEnoughStock(available);
        }

        var remainingQuantity = quantity.Value;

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
