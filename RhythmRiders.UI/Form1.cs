using RhythmRiders.BLL;
using RhythmRiders.Models;

namespace RhythmRiders.UI;

public partial class Form1 : Form
{
    private readonly ISongService? _songService;

    public Form1(ISongService? songService)
    {
        _songService = songService;
        InitializeComponent();

        // Load songs when the form loads
        this.Load += async (_, __) => await LoadSongsAsync();
    }

    private async Task LoadSongsAsync()
    {
        if (_songService == null) return;
        try
        {
            var songs = await _songService.GetAllAsync();
            songsGrid.DataSource = songs;
        }
        catch (Exception ex)
        {
            MessageBox.Show($"Failed to load songs: {ex.Message}", "Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }
}
