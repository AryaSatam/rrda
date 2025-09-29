using RhythmRiders.Models;

namespace RhythmRiders.BLL;

public interface ISongService
{
    Task<List<Song>> GetAllAsync(CancellationToken cancellationToken = default);
    Task AddAsync(Song song, CancellationToken cancellationToken = default);
}
