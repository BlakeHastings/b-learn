namespace BLearn.Cli;

/// <summary>Names the tool an agent runs blearn from, read from the environment that tool sets for its commands.</summary>
internal static class AgentHarness
{
    /// <summary>For example "claude-code 2.1.331 (cli)", or null when nothing identifies the tool.</summary>
    public static string? Detect() => Detect(Environment.GetEnvironmentVariable);

    internal static string? Detect(Func<string, string?> env)
    {
        if (Value(env("BLEARN_HARNESS")) is { } explicitName) return explicitName;

        // AI_AGENT is <tool>_<version>_<mode>, for example claude-code_2-1-331_agent.
        string? name = null, version = null;
        if (Value(env("AI_AGENT")) is { } aiAgent)
        {
            var parts = aiAgent.Split('_');
            name = parts[0];
            if (parts.Length > 1 && parts[1].Length > 0) version = parts[1].Replace('-', '.');
        }
        else if (env("CLAUDECODE") == "1") name = "claude-code";
        else if (Value(env("GEMINI_CLI")) is not null) name = "gemini-cli";
        else if (Value(env("CODEX_SANDBOX")) is not null) name = "codex";
        if (name is null) return null;

        var entry = name == "claude-code" ? Value(env("CLAUDE_CODE_ENTRYPOINT")) : null;
        return string.Join(' ', new[] { name, version, entry is null ? null : $"({entry})" }.Where(p => p is not null));
    }

    private static string? Value(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();
}
