using System.Text.Json;

namespace BLearn.Web;

/// <param name="Archived">Hidden from the store picker and dropdown, but kept on disk; opening it again unarchives it.</param>
public sealed record RecentStore(string Path, string Name, DateTimeOffset OpenedAt, bool Exists, bool Archived = false);

/// <summary>Recently opened stores, kept in the user profile (never in a repo or a store).</summary>
public static class RecentStores
{
    private const int Max = 20;

    // BLEARN_CONFIG_DIR moves it, so tests and throwaway sessions never touch the learner's own list.
    private static string FilePath => System.IO.Path.Combine(
        Environment.GetEnvironmentVariable("BLEARN_CONFIG_DIR") is { Length: > 0 } dir
            ? dir
            : System.IO.Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "b-learn"),
        "recent.json");

    public static IReadOnlyList<RecentStore> Load()
    {
        try
        {
            var list = JsonSerializer.Deserialize<List<RecentStore>>(File.ReadAllText(FilePath)) ?? [];
            return list.Select(r => r with { Exists = File.Exists(r.Path) }).ToList();
        }
        catch (Exception ex) when (ex is IOException or JsonException or UnauthorizedAccessException)
        {
            return [];
        }
    }

    /// <summary>Records that a store was opened; it moves to the top and is no longer archived.</summary>
    public static void Touch(string path, string name)
    {
        path = System.IO.Path.GetFullPath(path);
        var list = Load().Where(r => !Same(r.Path, path)).ToList();
        list.Insert(0, new RecentStore(path, name, DateTimeOffset.Now, true));
        Save(list.Take(Max));
    }

    /// <summary>False when the store is not in the list.</summary>
    public static bool SetArchived(string path, bool archived)
    {
        path = System.IO.Path.GetFullPath(path);
        var list = Load().ToList();
        var i = list.FindIndex(r => Same(r.Path, path));
        if (i < 0) return false;
        list[i] = list[i] with { Archived = archived };
        Save(list);
        return true;
    }

    public static void Remove(string path)
    {
        path = System.IO.Path.GetFullPath(path);
        Save(Load().Where(r => !Same(r.Path, path)));
    }

    private static bool Same(string a, string b) => string.Equals(a, b, StringComparison.OrdinalIgnoreCase);

    private static void Save(IEnumerable<RecentStore> list)
    {
        try
        {
            Directory.CreateDirectory(System.IO.Path.GetDirectoryName(FilePath)!);
            File.WriteAllText(FilePath, JsonSerializer.Serialize(list));
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            // Recent stores are a convenience; failing to record one must not fail the command.
        }
    }
}
