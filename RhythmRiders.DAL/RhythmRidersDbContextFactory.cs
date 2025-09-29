using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace RhythmRiders.DAL;

public class RhythmRidersDbContextFactory : IDesignTimeDbContextFactory<RhythmRidersDbContext>
{
    public RhythmRidersDbContext CreateDbContext(string[] args)
    {
        var optionsBuilder = new DbContextOptionsBuilder<RhythmRidersDbContext>();
        // Design-time connection string (matches appsettings.json in UI)
        var connectionString = "Data Source=(localdb)\\MSSQLLocalDB;Initial Catalog=RhythmRiders;Integrated Security=True;TrustServerCertificate=True";
        optionsBuilder.UseSqlServer(connectionString);
        return new RhythmRidersDbContext(optionsBuilder.Options);
    }
}
