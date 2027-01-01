using Microsoft.EntityFrameworkCore;

namespace Pantry;

internal sealed class PantryDbContext(DbContextOptions<PantryDbContext> options)
    : DbContext(options)
{
    public DbSet<Product> Products => Set<Product>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder
            .HasDefaultSchema("pantry")
            .ApplyConfigurationsFromAssembly(typeof(PantryDbContext).Assembly);
    }
}
