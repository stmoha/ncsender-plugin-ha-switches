**HA Switches is now HA Devices.** Same plugin, new name: it's not only for on/off switches
any more, and read-only sensors (chiller temperature, air pressure, dust bin…) are next.

Nothing to do if you already have it: the plugin id, settings and update channel are unchanged,
so ncSender updates it in place and keeps your webhook URL and device list. Press Ctrl+F5 after
updating if the Tools menu still shows the old name.

New here? Install the ZIP below in ncSender → Settings → Plugins → *Install Plugin*, then
Ctrl+F5. Needs the [ha-ncsender](https://github.com/stmoha/ha-ncsender) Home Assistant
integration v0.5.0 or later.

See [CHANGELOG.md](CHANGELOG.md) for the full history.
