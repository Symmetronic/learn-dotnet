using Households;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Pantry;

internal sealed class ProductConfiguration : IEntityTypeConfiguration<Product>
{
    public void Configure(EntityTypeBuilder<Product> builder)
    {
        builder.ToTable("products");

        builder
            .Property(product => product.Id)
            .HasConversion(id => id.Value, value => new ProductId(value))
            .ValueGeneratedNever();

        builder
            .Property(product => product.Name)
            .HasConversion(name => name.Value, value => new ProductName(value))
            .HasMaxLength(ProductName.MaxLength);

        builder
            .Property(product => product.HouseholdId)
            .HasConversion(id => id.Value, value => new HouseholdId(value));

        builder.HasIndex(product => product.HouseholdId);

        builder.HasMany(product => product.Batches).WithOne().IsRequired();
    }
}
