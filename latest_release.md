**Switches on the main screen.** Open HA Devices and tick **Show on main screen** under a device:
it gets its own switch next to ncSender's auxiliary outputs, and on the pendant, showing the
device's live state. No controller output is used.

![HA Devices with two devices ticked, and the LASER-air assist switch on ncSender's main screen at the left](https://raw.githubusercontent.com/stmoha/ncsender-plugin-ha-switches/main/images/main-screen.png)

- Needs **ncSender Pro 2.0.347** (Community 2.0.246) or newer and the webhook URL.
- The webhook URL has to work from the computer running ncSender. If `homeassistant.local` doesn't,
  use Home Assistant's IP address.
- ncSender holds these switches back with the controller off, in an alarm, before homing and while a
  job is paused. The buttons in the HA Devices window still work then.
- Press Ctrl+F5 after updating.

Needs the [ha-ncsender](https://github.com/stmoha/ha-ncsender) Home Assistant integration v0.5.0
or later. See [CHANGELOG.md](CHANGELOG.md) for the full history.
