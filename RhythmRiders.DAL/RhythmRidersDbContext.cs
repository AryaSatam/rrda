using Microsoft.EntityFrameworkCore;
using RhythmRiders.Models;

namespace RhythmRiders.DAL;

public class RhythmRidersDbContext : DbContext
{
    public RhythmRidersDbContext(DbContextOptions<RhythmRidersDbContext> options) : base(options)
    {
    }

    public DbSet<Song> Songs => Set<Song>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Song>(entity =>
        {
            entity.Property(p => p.Title).HasMaxLength(200).IsRequired();
            entity.Property(p => p.Artist).HasMaxLength(200).IsRequired();
            entity.Property(p => p.Album).HasMaxLength(200);
        });

        // Seed sample data
        modelBuilder.Entity<Song>().HasData(
            new Song { Id = 1, Title = "Shape of You", Artist = "Ed Sheeran", Album = "÷", ReleaseDate = new DateTime(2017, 1, 6) },
            new Song { Id = 2, Title = "Blinding Lights", Artist = "The Weeknd", Album = "After Hours", ReleaseDate = new DateTime(2019, 11, 29) },
            new Song { Id = 3, Title = "Levitating", Artist = "Dua Lipa", Album = "Future Nostalgia", ReleaseDate = new DateTime(2020, 3, 27) }
        );
    }
}
