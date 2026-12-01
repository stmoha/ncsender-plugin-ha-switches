# Releasing HA Devices

Same routine as the owner's other ncSender plugins (G-code Explorer, Rotary CAM).

1. **Change and test.** Edit `config.html` (the window) or `commands.js` (the script ncSender runs
   for the main-screen switches); `index.js` only opens the window on the Node-based v1 / pro-v1
   platforms. Bump `manifest.json`'s `version`, add a `CHANGELOG.md`
   entry and rewrite `latest_release.md`. Build a test ZIP with `python package.py vX.Y.Z-test1`
   and install it in ncSender (Settings → Plugins → Install Plugin, then Ctrl+F5).
2. **Commit** to `main` and push.
3. **Publish.** Open
   `https://github.com/stmoha/ncsender-plugin-ha-switches/releases/new?tag=vX.Y.Z&target=main&title=HA%20Devices%20vX.Y.Z`,
   leave the notes empty and click **Publish release**. (Claude's sessions can't create tags or
   releases; the owner clicks this.) The **Build and Release Plugin** workflow checks the tag
   matches `manifest.json`, attaches `com.cncdocs.ha-switches_vX.Y.Z.zip` and fills the notes in
   from `latest_release.md`. Tick *Set as a pre-release* for a beta: ncSender's stable channel
   only sees the latest full release.
4. **Registry.** ncSender's Plugin Manager lists plugins from
   [siganberg/ncSender.plugins-registry](https://github.com/siganberg/ncSender.plugins-registry)
   `plugins.json`. Updates for installed copies come from this repo's releases (the manifest's
   `repository`), so the registry entry only needs a PR when the name, description, icon or
   minimum versions change, or to bump the listed `version`. See `registry-entry.json`.

## Discord announcement

After the release build, the **Announce release on Discord** workflow posts the release title,
notes and link to the `#ha-switches-plugin` channel (betas are marked *(beta)*). Nothing to do by
hand.

The channel's webhook URL is the repository secret `DISCORD_WEBHOOK_URL`. This repo is public and
anyone holding the URL can post to the channel, so never commit it. To set or replace it, run this
and paste the URL at the prompt:

```
gh secret set DISCORD_WEBHOOK_URL --repo stmoha/ncsender-plugin-ha-switches
```

To preview a message, run the workflow by hand from the Actions tab with a release tag and
*dry_run* ticked (the default). Untick it to post that release, or to post it again.

## Testing without a machine

`config.html` runs inside ncSender's page. Its only server calls are
`/api/plugins/com.cncdocs.ha-switches/settings` (GET/PUT), `/api/send-command` (fallback route)
and the Home Assistant webhook (POST `text/plain`, `{"action":"states"}` or
`{"entity_id": …, "action": "on|off|toggle"}`). A small aiohttp server that serves `config.html`
inside a mock dialog, stores settings and fakes the webhook is enough to exercise every state.

For the main-screen switches the window also calls
`/api/plugins/com.cncdocs.ha-switches/request` (answered by `commands.js`) and `/api/settings`
(GET/PATCH, `auxOutputs`). `commands.js` has no imports, so it runs with a fake `pluginContext`.
ncSender runs it in Jint, not Node, with no `fetch` or `setTimeout`. Don't call
`pluginContext.log`: it is reported to crash the packaged app.
