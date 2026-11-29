using System.Text.RegularExpressions;
using System.Xml;
using System.Xml.Linq;

namespace BLearn.Domain;

/// <summary>
/// An animated or static picture that explains part of a concept. <see cref="Svg"/> is one SVG document written to
/// the visual format (see <see cref="VisualFormat"/>); <see cref="Anchor"/> quotes the passage it explains, or is null
/// for a visual of the whole concept.
/// </summary>
public sealed record Visual(string Id, string Title, string? Anchor, string Kind, string Svg);

/// <summary>
/// The shape a visual must have to be stored. The UI renders visuals in a sandbox that blocks all network access, so
/// these checks are not the security boundary: they catch broken or off-format output early, with errors an agent can fix.
/// </summary>
/// <remarks>
/// Format: a root <c>&lt;svg viewBox&gt;</c> with <c>&lt;title&gt;</c> and <c>&lt;desc&gt;</c>. Elements that appear in
/// a step carry <c>data-step="n"</c>; each step has a caption element <c>data-caption="n"</c>. Colours come from the
/// theme variables (<c>var(--bl-...)</c>). An optional inline <c>&lt;script&gt;</c> makes it interactive.
/// </remarks>
public static partial class VisualFormat
{
    public const int MaxBytes = 64 * 1024;
    public const int MaxCaptionWords = 20;

    public static readonly string[] Kinds = ["static", "stepped", "interactive"];

    private static readonly HashSet<string> ForbiddenElements =
        ["foreignObject", "iframe", "object", "embed", "a", "form", "base", "link", "meta", "audio", "video", "input", "textarea", "button"];

    private static readonly string[] ColorAttributes = ["fill", "stroke", "color", "stop-color", "flood-color", "lighting-color"];

    [GeneratedRegex(@"#[0-9a-fA-F]{3,8}\b|\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\s*\(", RegexOptions.IgnoreCase)]
    private static partial Regex LiteralColor();

    [GeneratedRegex(@"url\(\s*['""]?(?!#|data:)", RegexOptions.IgnoreCase)]
    private static partial Regex ExternalUrl();

    [GeneratedRegex(@"@import|\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|\beval\s*\(|new\s+Function|\bimport\s*\(|\blocation\b|\bopen\s*\(|document\.cookie|localStorage|sessionStorage|indexedDB|\bparent\b|\btop\b\s*\.|postMessage", RegexOptions.IgnoreCase)]
    private static partial Regex ForbiddenScript();

    [GeneratedRegex(@"[\p{L}\p{N}][\p{L}\p{N}'’-]*")]
    private static partial Regex Word();

    /// <summary>Checks the SVG and returns its kind (static, stepped or interactive). Throws with the first problem found.</summary>
    public static string Check(string svg)
    {
        if (string.IsNullOrWhiteSpace(svg)) throw Bad("The visual is empty.");
        if (System.Text.Encoding.UTF8.GetByteCount(svg) > MaxBytes) throw Bad($"The visual is over {MaxBytes / 1024} KB. Simplify it.");

        XDocument doc;
        try { doc = XDocument.Parse(svg, LoadOptions.None); }
        catch (XmlException ex) { throw Bad($"The visual is not well-formed XML (line {ex.LineNumber}): {ex.Message}"); }

        var root = doc.Root!;
        if (root.Name.LocalName != "svg") throw Bad("The root element must be <svg>.");
        if (root.Attribute("viewBox") is null) throw Bad("The <svg> needs a viewBox so it scales to the page.");
        if (root.Attribute("width") is not null || root.Attribute("height") is not null)
            throw Bad("Leave width and height off the <svg>; the viewBox sizes it.");
        if (!root.Elements().Any(e => e.Name.LocalName == "title" && e.Value.Trim().Length > 0)) throw Bad("Add a <title> as the first child of <svg>.");
        if (!root.Elements().Any(e => e.Name.LocalName == "desc" && e.Value.Trim().Length > 0)) throw Bad("Add a <desc> that says in words what the visual shows.");

        var interactive = false;
        foreach (var el in root.DescendantsAndSelf())
        {
            var name = el.Name.LocalName;
            if (ForbiddenElements.Contains(name)) throw Bad($"<{name}> is not allowed in a visual.");
            if (name == "script")
            {
                if (el.Attribute("src") is not null) throw Bad("Scripts must be inline; <script src> is not allowed.");
                if (ForbiddenScript().Match(el.Value) is { Success: true } m) throw Bad($"The script uses '{m.Value.Trim()}'. Visuals run offline and cannot reach the page, the network or storage.");
                interactive = true;
            }
            if (name == "style")
            {
                if (ExternalUrl().IsMatch(el.Value) || el.Value.Contains("@import", StringComparison.OrdinalIgnoreCase))
                    throw Bad("Styles may only reference #ids or data: URIs.");
                if (LiteralColor().Match(el.Value) is { Success: true } c)
                    throw Bad($"Use theme colours (var(--bl-...)) instead of '{c.Value}', so the visual works in light and dark themes.");
            }
            foreach (var a in el.Attributes())
            {
                var an = a.Name.LocalName;
                if (an.StartsWith("on", StringComparison.OrdinalIgnoreCase)) throw Bad($"Event attributes like {an} are not allowed; use a <script> instead.");
                if (an is "href" or "src" && !a.Value.StartsWith('#') && !a.Value.StartsWith("data:image/", StringComparison.OrdinalIgnoreCase))
                    throw Bad($"{an}=\"{a.Value}\" points outside the visual. Only #ids and data:image URIs are allowed.");
                if (an == "style" && (ExternalUrl().IsMatch(a.Value) || LiteralColor().IsMatch(a.Value)))
                    throw Bad("Inline styles must use theme colours and may only reference #ids.");
                if (ColorAttributes.Contains(an) && !IsThemeColor(a.Value))
                    throw Bad($"{an}=\"{a.Value}\" is a literal colour. Use var(--bl-...), currentColor, none or url(#id).");
            }
        }

        var steps = root.Descendants().Select(e => e.Attribute("data-step")?.Value).Where(v => v is not null)
            .Select(v => int.TryParse(v, out var n) && n > 0 ? n : throw Bad($"data-step=\"{v}\" must be a whole number from 1.")).Distinct().Order().ToList();
        var captions = root.Descendants().Where(e => e.Attribute("data-caption") is not null)
            .ToDictionary(e => int.TryParse(e.Attribute("data-caption")!.Value, out var n) ? n : throw Bad($"data-caption=\"{e.Attribute("data-caption")!.Value}\" must be a step number."),
                e => e.Value.Trim());
        if (steps.Count > 0)
        {
            if (steps[0] != 1 || steps[^1] != steps.Count) throw Bad($"Steps must run 1, 2, 3 without gaps; found {string.Join(", ", steps)}.");
            foreach (var s in steps)
            {
                if (!captions.TryGetValue(s, out var text) || text.Length == 0) throw Bad($"Step {s} needs a caption: an element with data-caption=\"{s}\".");
                var words = Word().Matches(text).Count;
                if (words > MaxCaptionWords) throw Bad($"The caption for step {s} is {words} words. Keep captions to what to notice, under {MaxCaptionWords} words.");
            }
        }
        return interactive ? "interactive" : steps.Count > 0 ? "stepped" : "static";
    }

    private static bool IsThemeColor(string v)
    {
        v = v.Trim();
        return v is "none" or "currentColor" or "transparent" or "inherit"
            || v.StartsWith("var(--bl-", StringComparison.Ordinal)
            || v.StartsWith("url(#", StringComparison.Ordinal);
    }

    private static DomainViolation Bad(string message) => new("visual-format", message);
}
