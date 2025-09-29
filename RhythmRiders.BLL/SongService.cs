using Microsoft.EntityFrameworkCore;
using RhythmRiders.DAL;
using RhythmRiders.Models;

namespace RhythmRiders.BLL;

public class SongService : ISongService
{
    private readonly DbContextOptions<RhythmRidersDbContext> _options;

    public SongService(DbContextOptions<RhythmRidersDbContext> options)
    {
        _options = options;
    }

    public async Task<List<Song>> GetAllAsync(CancellationToken cancellationToken = default)
    {
        using var db = new RhythmRidersDbContext(_options);
        return await db.Songs.OrderBy(s => s.Title).ToListAsync(cancellationToken);
    }

    public async Task AddAsync(Song song, CancellationToken cancellationToken = default)
    {
        using var db = new RhythmRidersDbContext(_options);
        db.Songs.Add(song);
        await db.SaveChangesAsync(cancellationToken);
    }
}
