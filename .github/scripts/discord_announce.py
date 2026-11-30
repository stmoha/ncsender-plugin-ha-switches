"""Post a GitHub release to the Discord channel webhook.

Reads the JSON of `gh release view <tag> --json name,tagName,body,url,isPrerelease`
on stdin. The webhook URL comes from DISCORD_WEBHOOK_URL (a repository secret: this
repo is public, so the URL must never be committed). DRY_RUN=true prints the message
instead of sending it.
"""
import json
import os
import re
import sys
import urllib.error
import urllib.request

LIMIT = 2000  # Discord's maximum message length
SUPPRESS_EMBEDS = 4
BLOCK_START = re.compile(r"\s*([-*+] |\d+\. |#|>|\||```)")


def unwrap(text):
    """Join hard-wrapped lines: Discord shows every newline."""
    out, fenced = [], False
    for line in text.replace("\r\n", "\n").split("\n"):
        fence = line.lstrip().startswith("```")
        joinable = (
            out
            and not fenced
            and line.strip()
            and out[-1].strip()
            and not BLOCK_START.match(line)
            and not out[-1].lstrip().startswith(("#", "```", "|"))
        )
        if joinable:
            out[-1] = f"{out[-1].rstrip()} {line.strip()}"
        else:
            out.append(line)
        fenced ^= fence
    return "\n".join(out).strip()


def absolute_links(text, repo, tag):
    """[CHANGELOG.md](CHANGELOG.md) only resolves on GitHub: point it there."""
    return re.sub(
        r"\]\((?![a-z]+:|#)([^)\s]+)\)",
        lambda m: f"](https://github.com/{repo}/blob/{tag}/{m.group(1)})",
        text,
    )


def build_message(release, repo):
    tag = release["tagName"]
    title = release.get("name") or tag
    if release.get("isPrerelease"):
        title += " (beta)"
    head = f"**{title}** is out\n\n"
    tail = f"\n\nDownload and full notes: {release['url']}"
    body = absolute_links(unwrap(release.get("body") or ""), repo, tag)
    room = LIMIT - len(head) - len(tail)
    if len(body) > room:
        body = body[: room - 2].rsplit("\n", 1)[0].rstrip() + "\n…"
    return head + body + tail


def main():
    release = json.load(sys.stdin)
    repo = os.environ.get("GITHUB_REPOSITORY", "stmoha/ncsender-plugin-ha-switches")
    message = build_message(release, repo)

    if os.environ.get("DRY_RUN", "").lower() == "true":
        sys.stdout.buffer.write((message + "\n").encode("utf-8"))
        return 0

    webhook = os.environ.get("DISCORD_WEBHOOK_URL", "").strip()
    if not webhook:
        print("::warning::DISCORD_WEBHOOK_URL secret is not set; nothing posted to Discord.")
        return 0

    payload = {
        "content": message,
        "flags": SUPPRESS_EMBEDS,
        "allowed_mentions": {"parse": []},  # release notes can never ping anyone
    }
    try:
        # Inside the try: a malformed URL raises here, with the URL in the message.
        request = urllib.request.Request(
            webhook,
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                # Discord's edge rejects urllib's default User-Agent.
                "User-Agent": "release-announcer/1.0",
            },
        )
        with urllib.request.urlopen(request, timeout=30):
            pass
    except urllib.error.HTTPError as err:
        print(f"::error::Discord refused the message: HTTP {err.code}")
        return 1
    except (urllib.error.URLError, TimeoutError, ValueError) as err:
        # The exception text could contain the URL, so only name its type.
        print(f"::error::Could not reach Discord: {type(err).__name__}")
        return 1
    print(f"Posted {release['tagName']} to Discord.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
