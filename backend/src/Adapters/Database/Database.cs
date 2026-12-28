using System.Net.Sockets;
using Npgsql;

namespace Adapters;

public sealed class Database : IAsyncDisposable
{
    private readonly NpgsqlDataSource _dataSource;

    internal Database(NpgsqlDataSource dataSource) => _dataSource = dataSource;

    public async Task<bool> IsReachable(CancellationToken cancellationToken)
    {
        try
        {
            await using var command = _dataSource.CreateCommand("SELECT 1");
            _ = await command.ExecuteScalarAsync(cancellationToken);
            return true;
        }
        catch (Exception exception)
            when (exception is NpgsqlException or SocketException or TimeoutException)
        {
            return false;
        }
    }

    public ValueTask DisposeAsync() => _dataSource.DisposeAsync();
}
