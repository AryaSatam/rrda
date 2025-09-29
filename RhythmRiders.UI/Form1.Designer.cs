namespace RhythmRiders.UI;

partial class Form1
{
    /// <summary>
    ///  Required designer variable.
    /// </summary>
    private System.ComponentModel.IContainer components = null;

    /// <summary>
    ///  Clean up any resources being used.
    /// </summary>
    /// <param name="disposing">true if managed resources should be disposed; otherwise, false.</param>
    protected override void Dispose(bool disposing)
    {
        if (disposing && (components != null))
        {
            components.Dispose();
        }
        base.Dispose(disposing);
    }

    #region Windows Form Designer generated code

    /// <summary>
    ///  Required method for Designer support - do not modify
    ///  the contents of this method with the code editor.
    /// </summary>
    private void InitializeComponent()
    {
        this.components = new System.ComponentModel.Container();
        this.songsGrid = new System.Windows.Forms.DataGridView();
        ((System.ComponentModel.ISupportInitialize)(this.songsGrid)).BeginInit();
        this.SuspendLayout();
        // 
        // songsGrid
        // 
        this.songsGrid.AllowUserToAddRows = false;
        this.songsGrid.AllowUserToDeleteRows = false;
        this.songsGrid.Anchor = ((System.Windows.Forms.AnchorStyles)((((System.Windows.Forms.AnchorStyles.Top | System.Windows.Forms.AnchorStyles.Bottom) 
            | System.Windows.Forms.AnchorStyles.Left) 
            | System.Windows.Forms.AnchorStyles.Right)));
        this.songsGrid.ColumnHeadersHeightSizeMode = System.Windows.Forms.DataGridViewColumnHeadersHeightSizeMode.AutoSize;
        this.songsGrid.Location = new System.Drawing.Point(12, 12);
        this.songsGrid.Name = "songsGrid";
        this.songsGrid.ReadOnly = true;
        this.songsGrid.RowHeadersVisible = false;
        this.songsGrid.RowTemplate.Height = 25;
        this.songsGrid.Size = new System.Drawing.Size(776, 426);
        this.songsGrid.TabIndex = 0;
        // 
        // Form1
        // 
        this.AutoScaleMode = System.Windows.Forms.AutoScaleMode.Font;
        this.ClientSize = new System.Drawing.Size(800, 450);
        this.Controls.Add(this.songsGrid);
        this.Name = "Form1";
        this.Text = "Rhythm Riders";
        ((System.ComponentModel.ISupportInitialize)(this.songsGrid)).EndInit();
        this.ResumeLayout(false);
    }

    #endregion

    private System.Windows.Forms.DataGridView songsGrid;
}
