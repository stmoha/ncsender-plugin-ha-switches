# HA Devices — ncSender plugin

*Formerly **HA Switches** (renamed in 0.2.0; same plugin id, settings and updates carry over).*

Needs the [ha-ncsender](https://github.com/stmoha/ha-ncsender) Home Assistant integration,
**v0.5.0 or later**.

Switch Home Assistant devices from ncSender's screen: chiller, air assist, dust collector, lights,
even the controller's own power. Each device gets On/Off buttons and, once connected directly, its
live on/off state. On ncSender Pro 2.0.347 or newer, any of them can also be a switch on the
[main screen](#switches-on-the-main-screen) and the pendant.

![HA Devices in ncSender: one toggle per device with its live state; Hold and Slow tags on the switches that need them](images/switches.png)

Two ways to reach Home Assistant:

- **Direct (recommended, integration v0.5.0b2+).** The plugin posts to a local-only webhook that the
  **ha-ncsender** integration registers. Works with the controller off, before homing, in an alarm
  and while a job is paused, so it can switch on the controller itself.
- **Through the controller (fallback).** With no webhook URL set, each button sends a comment line
  such as `(HA switch.shop_lights ON)`. grblHAL ignores it and answers `ok`, and the integration
  switches the device once it sees the line acknowledged. Needs the controller connected and no job
  paused. The same comment works inside a G-code file.

Either way, only devices you allowed in the integration's Configure screen respond, so a G-code
file you downloaded can't switch your other devices.

## Setup

1. **Home Assistant** → Settings → Devices & services → ncSender → **Configure**.
   - Under *Devices ncSender may switch*, pick the entities and Submit.
   - Copy the **webhook URL** shown at the top of the same dialog.
2. **ncSender** → Settings → Plugins → *Install Plugin* → choose the ZIP from the
   [latest release](https://github.com/stmoha/ncsender-plugin-ha-switches/releases/latest)
   (`com.cncdocs.ha-switches_vX.Y.Z.zip`). Press Ctrl+F5 if the Plugins tab doesn't show
   **HA Devices** yet. Once installed, ncSender offers updates from this repo's releases.
3. Open **HA Devices** → *Edit HA Devices settings* (the bar at the bottom: click it to open, click it again or press *Close settings* to close):
   - Paste the webhook URL into *Home Assistant webhook URL*. *Find it in Home Assistant ↗* opens
     the integration page.
   - Under *Switches*, press **+ Add device** for each device, pick it from the list (with the webhook URL
     set, it lists the devices allowed in step 1), give it a name if you like, then **Save**.
     **Fill from Home Assistant** adds every allowed device not listed yet in one go.
     Each device has three switches: **Show** (off hides it without removing it), **Hold** and **Slow**
     (below); ↑ ↓ reorder and × removes.

   ![The settings panel open: webhook URL (blurred here), and two devices, each with a device list, a name, Show / Hold / Slow switches and move / remove buttons](images/settings.png)

   **Or leave the list empty** (with the webhook URL set): every device allowed in step 1 is shown under
   Home Assistant's names, and follows Home Assistant as you allow or remove devices. Add devices to choose
   names, order, Hold or Slow.

   **Edit as text** switches to the list as text, one device per line (`Name, entity_id[, hold][, slow]`,
   `#` for notes and hidden lines), coloured like ncSender's G-code editor:

   ```
   Chiller, switch.s4_cnc_chiller
   Air, switch.garage_cnc_air
   Dust collector, switch.garage_dust_collector_shelly_1_gen4
   ```

4. With the webhook set, each device is a toggle showing its live state (refreshed every 3 s).
   Without it, each device has **On** / **Off** buttons, since the plugin can't see the state.

**Hold to press.** Turn on **Hold** (`, hold` as text) and the device's buttons need a 1-second press, with a fill bar showing progress, like ncSender's own
*Hold* outputs. Use it for anything that shouldn't switch on a stray click.

**Slow devices.** Turn on **Slow** (`, slow` as text) for a device that takes a while to change, so the toggle keeps
pulsing for up to 15 minutes instead of giving up after 10 s. Example: a compressor whose Off runs a
script that waits for the compression cycle to finish. Point the plugin at a Home Assistant
[template switch](https://www.home-assistant.io/integrations/template/) whose `turn_off` starts
that script (`script.turn_on`) and whose state follows the real plug, then add it with Slow on.
Hold and Slow can be combined.

**Notes (text only).** In the text, anything after `#` is ignored, so you can comment out a line or
annotate one. The simple editor keeps a line's note and shows a commented-out device with Show off;
a list with headings like `# Shop` opens as text:

```
# Shop
Dust collector, switch.dust_collector       # Shelly in the panel
Compressor, switch.compressor_safe, slow    # off waits for the cycle to end
# Test lamp, light.bench
```

## Switches on the main screen

Tick **Show on main screen** under a device. It gets its own switch next to ncSender's other
auxiliary outputs (and on the pendant), showing the device's live state. Untick to remove it.

![HA Devices with two devices ticked, and the LASER-air assist switch on ncSender's main screen at the left](images/main-screen.png)

- Needs **ncSender Pro 2.0.347** (Community 2.0.246) or newer, and the webhook URL. No controller
  output is used.
- ncSender itself talks to Home Assistant for these switches, so the webhook URL has to work from
  the computer running ncSender, not only from your browser. If `homeassistant.local` doesn't work
  there, use Home Assistant's IP address. The window says so when ncSender can't get through.
- ncSender holds these switches back with the controller off, in an alarm, before homing and while a
  job is paused. The buttons in the HA Devices window still work then. A switch tapped during a
  pause may look changed for a few seconds before it goes back.
- A line with `hold` makes a *Hold* output. The entry is an ordinary one in ncSender's **Settings →
  Auxiliary I/O**, where you can also set *AutoOff* or give it another name. ncSender may read that
  list only when the page loads, so after ticking a box here, press Ctrl+F5 before editing there.

## More options

**Opening it with the controller off.** ncSender greys out its Plugins tab unless it is Idle. Open
the same window from **Settings → Plugins → HA Devices → Settings**.

**Keyboard shortcuts.** *Keyboard shortcuts…* opens ncSender's Settings → Controls, where *HA
Devices* can be bound to a key to open this window. ncSender has no key binding for a single
auxiliary output yet, so a shortcut can't toggle one device.

## Limits

- The webhook URL is stored in the plugin's settings, which anyone who can reach ncSender on your
  network can read (ncSender has no login). The webhook only accepts local-network requests and only
  switches the devices you allowed, which is the same reach ncSender's own buttons give them anyway.
- The fallback route doesn't work while paused or with the controller off (see above).
- With the webhook set, ncSender asks Home Assistant for the device states every 5 s, so the
  main-screen switches follow changes made elsewhere. The plugin asks for the `network` permission
  for this and for switching.

## Debugging

Every command the integration sees fires an `ncsender_ha_command` event
(`entity_id`, `service`, `allowed`, `source` = `webhook` or `command`). Developer tools → Events →
listen to `ncsender_ha_command`, then press a button. `allowed: false` means the entity isn't in
Configure. "Can't reach Home Assistant" means the webhook URL is wrong or the integration is older
than v0.5.0b2.

## Building

`python package.py [label]` writes `dist/com.cncdocs.ha-switches_<label>.zip` (default label
`v<version>` from `manifest.json`). Releases are built by GitHub; see [RELEASING.md](RELEASING.md).
