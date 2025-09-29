using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using RhythmRiders.DAL;
using RhythmRiders.BLL;

namespace RhythmRiders.UI;

static class Program
{
    /// <summary>
    ///  The main entry point for the application.
    /// </summary>
    [STAThread]
    static void Main()
    {
        // To customize application configuration such as set high DPI settings or default font,
        // see https://aka.ms/applicationconfiguration.
        ApplicationConfiguration.Initialize();

        // Load configuration (appsettings.json)
        var config = new ConfigurationBuilder()
            .SetBasePath(AppContext.BaseDirectory)
            .AddJsonFile("appsettings.json", optional: true, reloadOnChange: true)
            .Build();

        // Build EF Core DbContextOptions using the connection string
        var connectionString = config.GetConnectionString("RhythmRidersDb");
        if (!string.IsNullOrWhiteSpace(connectionString))
        {
            var options = new DbContextOptionsBuilder<RhythmRidersDbContext>()
                .UseSqlite(connectionString)
                .Options;

            // Apply migrations (creates DB if not exists)
            using (var db = new RhythmRidersDbContext(options))
            {
                db.Database.Migrate();
            }

            // Compose services and start UI
            var songService = new SongService(options);
            Application.Run(new Form1(songService));
            return;
        }

        // Fallback if no connection string
        Application.Run(new Form1(null));
    }    
}