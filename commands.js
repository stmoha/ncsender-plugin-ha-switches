/**
 * HA Devices background script. Lists each switch with ncSender as an output of
 * the plugin's own (pluginContext.outputs: ncSender Pro 2.0.347+, Community
 * 2.0.246+), so it can be put on the main screen and the pendant.
 *
 * ncSender runs this itself, not in a browser: no fetch or setTimeout, and every
 * callback holds the lock the machine's commands wait on, so nothing here waits.
 * Switching goes to the integration's webhook, like the window's buttons.
 * pluginContext.log is left alone: it is reported to crash the packaged app.
 */
var ENTITY_RE = /^[a-z_][a-z0-9_]*\.[a-z0-9_]+$/;
var WEBHOOK_RE = /^https?:\/\/[^\s/]+(\/[^\s]*)?\/api\/webhook\/[A-Za-z0-9_-]+$/;
var POLL_MS = 5000;
var ANNOUNCE_EVERY = 2;                 // polls between re-sending the list
var CONFIRM_MS = 10000;                 // how long a device may take to report
var SLOW_CONFIRM_MS = 15 * 60000;       // the same for "slow" switches

var webhookUrl = '';
var rev = 0;                            // which Save these settings came from
var devices = [];
var auto = false;                       // no list saved: show every device HA allows
var polling = false;
var polls = 0;
var problem = null;                     // why the last refresh failed, or null

function host() {
  var p = typeof pluginContext !== 'undefined' ? pluginContext : null;
  return p && p.outputs && p.http ? p : null;
}

// ncSender output ids are letters, digits, - and _, 40 at most. "." isn't allowed
// and "-" never occurs in an entity ID, so the swap can't collide; long ones end
// in a hash. Saved main-screen switches name this id: never change it.
function outputId(entity) {
  var id = entity.replace(/\./g, '-');
  if (id.length <= 40) return id;
  var h = 2166136261;
  for (var i = 0; i < entity.length; i++) h = Math.imul(h ^ entity.charCodeAt(i), 16777619) >>> 0;
  return id.slice(0, 31) + '-' + ('0000000' + h.toString(16)).slice(-8);
}

function post(body, timeoutMs, callback) {
  return pluginContext.http.request({
    url: webhookUrl,
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: JSON.stringify(body),
    timeoutMs: timeoutMs
  }, function (r) {
    var answer = null;
    try { answer = JSON.parse(r.body); } catch (e) {}
    callback(r, answer);
  });
}

function why(r, answer) {
  if (answer && answer.error) return answer.error;
  // Home Assistant answers an unknown webhook with an empty 200.
  if (r.status === 200) return 'Home Assistant didn’t recognise the webhook URL';
  return 'can’t reach Home Assistant (' + (r.error || 'HTTP ' + r.status) + ')';
}

// d.on is what ncSender has been told.
function show(d, on) {
  if (d.on === on) return;
  d.on = on;
  pluginContext.outputs.setState(d.id, on);
}

function device(entity, name, slow) {
  return { id: outputId(entity), entity: entity, name: name, slow: slow,
           on: false, real: null, state: null, target: null, until: 0, seq: 0 };
}

// HA names an entity "<device> <entity>", so a device with one switch often comes
// back as "Dust Collector Dust Collector": keep one copy. config.html has the same.
function shortName(name, entity) {
  var words = String(name || '').replace(/#/g, '').trim().split(/\s+/).filter(Boolean);
  var half = words.length / 2;
  if (half >= 1 && half % 1 === 0 &&
      words.slice(0, half).join(' ').toLowerCase() === words.slice(half).join(' ').toLowerCase()) words = words.slice(half);
  return words.join(' ') || entity;
}

// With no list saved, the devices are whatever Home Assistant allows right now.
function followAllowed(states) {
  devices = devices.filter(function (d) {
    if (states[d.entity]) return true;
    if (pluginContext.outputs.remove) pluginContext.outputs.remove(d.id);
    return false;
  });
  var have = {};
  devices.forEach(function (d) { have[d.entity] = true; });
  Object.keys(states).filter(function (e) { return ENTITY_RE.test(e) && !have[e]; }).map(function (e) {
    return device(e, shortName(states[e] && states[e].name, e), false);
  }).sort(function (a, b) { return a.name.localeCompare(b.name); }).forEach(function (d) {
    devices.push(d);
    register(d);
  });
}

function register(d) {
  pluginContext.outputs.register({
    id: d.id,
    name: d.name,
    onSet: function (on) { return switchDevice(d, !!on); }
  });
}

// Registering again keeps the state and sends the list to every screen. A screen
// moves its switch as soon as it is tapped, and stays wrong if ncSender then held
// the line back (a paused job, say); this puts it right.
function announce() {
  if (devices.length) register(devices[0]);
}

// ncSender takes the switch to be as asked once this returns true; Home
// Assistant's answer, or a later refresh, puts it right if that didn't happen.
function switchDevice(d, on) {
  var seq = ++d.seq;
  var sent = post({ entity_id: d.entity, action: on ? 'on' : 'off' }, 10000, function (r, answer) {
    if (seq !== d.seq) return;          // switched again since
    if (r.ok && answer && answer.ok) {
      if (answer.state === (on ? 'on' : 'off')) { d.target = null; d.real = on; }
      return;
    }
    d.target = null;
    show(d, d.real === null ? !on : d.real);
    if (pluginContext.showNotice) {
      pluginContext.showNotice('HA Devices', d.name + ' was not switched: ' + why(r, answer));
    }
  });
  if (!sent) return false;
  d.on = on;
  d.target = on;
  d.until = Date.now() + (d.slow ? SLOW_CONFIRM_MS : CONFIRM_MS);
  return true;
}

function follow(d, state) {
  d.state = state;
  d.real = state === 'on' ? true : state === 'off' ? false : null;
  if (d.target !== null) {
    // Still waiting for the device to report what was asked of it.
    if (d.real !== d.target && Date.now() < d.until) return;
    d.target = null;
  }
  show(d, d.real === true);
}

function poll() {
  if (++polls % ANNOUNCE_EVERY === 0) announce();
  if (polling) return;
  polling = post({ action: 'states' }, 8000, function (r, answer) {
    polling = false;
    if (!r.ok || !answer || !answer.states) { problem = why(r, answer); return; }
    problem = null;
    if (auto) followAllowed(answer.states);
    devices.forEach(function (d) {
      var s = answer.states[d.entity];
      follow(d, s ? s.state : 'not allowed in HA');
    });
  });
}

// ncSender reloads the script whenever the plugin's settings are saved, which
// drops the outputs, timers and variables; this builds them again.
function buildInitialConfig(raw) {
  raw = raw || {};
  webhookUrl = typeof raw.webhookUrl === 'string' && WEBHOOK_RE.test(raw.webhookUrl) ? raw.webhookUrl : '';
  rev = Number(raw.rev) || 0;
  devices = [];
  var seen = {};
  var list = raw.switches && raw.switches.length ? raw.switches : [];
  for (var i = 0; i < list.length; i++) {
    var s = list[i];
    var entity = s ? String(s.entity || '') : '';
    if (!ENTITY_RE.test(entity) || seen[entity]) continue;
    seen[entity] = true;
    devices.push(device(entity, String(s.name || entity), s.slow === true));
  }
  // An empty list (not even commented-out lines) shows every device HA allows.
  auto = !devices.length && !(typeof raw.text === 'string' && raw.text.trim());
  // Without the webhook there is no state to show, so nothing is listed.
  if (host() && webhookUrl && (devices.length || auto)) {
    devices.forEach(register);
    pluginContext.setInterval(poll, POLL_MS);
    poll();
  }
  return raw;
}

// The window asks which switches ncSender can show, and after putting one on the
// main screen has the list sent again so the new switch starts in the right state.
function onRequest(req) {
  var p = host();
  if (!p) return { supported: false };
  if (req && req.action === 'announce' && webhookUrl) announce();
  var items = webhookUrl ? devices.map(function (d) {
    return { entity: d.entity, command: p.outputs.command(d.id, true), on: d.on, state: d.state };
  }) : [];
  return { supported: true, rev: rev, webhook: !!webhookUrl, problem: problem, items: items };
}

export { buildInitialConfig, onRequest, outputId, poll };
