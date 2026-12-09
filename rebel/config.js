// QLab Rebel: the connection page.
// Several QLab machines (slots F53QL1, F53QL2...), groups of machines, and the settings
// that the 'Set connection settings' action can change (with a Change back tick).

export const DefaultMachineCount = 3
export const DefaultGroupCount = 1
/** Machine slots that get a Bonjour list (each needs its own entry in manifest.json) */
export const BonjourSlots = 8
export const MaxCount = 9999

const DefaultNames = ['Main', 'Backup', 'Backup 2']

export const CrewNotice =
	'QLab Rebel is part of a little crew of Companion modules: some brand new, some old favourites given a good tweak. ' +
	"Want to know who else is in the crew, or grab the freshest version of each one? It's all here: " +
	'<a href="https://github.com/nisted/companion-modules" target="_blank">https://github.com/nisted/companion-modules</a>'

/** Delay choices: a dropdown you can also type into (milliseconds) */
export function delayChoices(withOwn) {
	const list = []
	if (withOwn) list.push({ id: 'own', label: "Each machine's own delay (connection page)" })
	list.push({ id: '0', label: '0 (no delay)' })
	for (let s = 1; s <= 10; s++) list.push({ id: String(s * 1000), label: `${s * 1000} (${s} second${s > 1 ? 's' : ''})` })
	return list
}

/**
 * Check a delay typed or picked: whole or decimal milliseconds, 0 or more, no upper limit.
 * @returns {{ok: true, ms: number} | {ok: false, why: string}}
 */
export function parseDelay(value) {
	const text = String(value ?? '').trim()
	if (text === '') return { ok: false, why: 'is blank' }
	const lead = text.match(/^-?\d+(\.\d+)?/)
	if (!lead) return { ok: false, why: `"${text}" isn't a number of milliseconds` }
	const ms = Number(lead[0])
	if (!Number.isFinite(ms)) return { ok: false, why: `"${text}" isn't a number of milliseconds` }
	if (ms < 0) return { ok: false, why: `${text} is below 0` }
	return { ok: true, ms }
}

/** Number of machine slots on this connection */
export function machineCount(config) {
	const n = Math.floor(Number(config?.machine_count))
	return Number.isFinite(n) && n >= 1 ? Math.min(n, MaxCount) : DefaultMachineCount
}

/** Number of groups on this connection (the built-in group All is extra) */
export function groupCount(config) {
	const n = Math.floor(Number(config?.group_count))
	return Number.isFinite(n) && n >= 0 ? Math.min(n, MaxCount) : DefaultGroupCount
}

export function fixedName(slot) {
	return `F53QL${slot}`
}

export function defaultMachineName(slot) {
	return DefaultNames[slot - 1] ?? `Backup ${slot - 1}`
}

/** A machine's friendly name, as typed (or its default) */
export function friendlyName(config, slot) {
	const name = String(config?.[`m${slot}_name`] ?? '').trim()
	return name === '' ? defaultMachineName(slot) : name
}

/** "F53QL2 Backup" */
export function machineLabel(config, slot) {
	return `${fixedName(slot)} ${friendlyName(config, slot)}`
}

export function groupName(config, g) {
	const name = String(config?.[`g${g}_name`] ?? '').trim()
	return name === '' ? `Group ${g}` : name
}

/**
 * The machines in a group, in priority order, from the typed slot numbers ("1, 2, 3").
 * Numbers that aren't machine slots are left out; repeats count once.
 */
export function groupMembers(config, g) {
	const text = String(config?.[`g${g}_members`] ?? '')
	const count = machineCount(config)
	const out = []
	for (const part of text.split(/[\s,;]+/)) {
		if (part === '') continue
		const n = Number(part.replace(/^F53QL/i, ''))
		if (Number.isInteger(n) && n >= 1 && n <= count && !out.includes(n)) out.push(n)
	}
	return out
}

/** Slot numbers typed in a group that aren't machines on this connection */
export function groupMemberProblems(config, g) {
	const text = String(config?.[`g${g}_members`] ?? '')
	const count = machineCount(config)
	return text
		.split(/[\s,;]+/)
		.filter((p) => p !== '')
		.filter((p) => {
			const n = Number(p.replace(/^F53QL/i, ''))
			return !(Number.isInteger(n) && n >= 1 && n <= count)
		})
}

/** The slot a machine copies its workspace and cue list from (0 = its own) */
export function duplicateOf(config, slot) {
	const n = Number(String(config?.[`m${slot}_dup`] ?? 'none').replace(/^m/, ''))
	return Number.isInteger(n) && n >= 1 && n !== slot && n <= machineCount(config) ? n : 0
}

/** Follow a chain of 'Duplicate machine X' to the machine that really holds the settings */
export function duplicateRoot(config, slot) {
	const seen = new Set([slot])
	let at = slot
	for (;;) {
		const next = duplicateOf(config, at)
		if (next === 0 || seen.has(next)) return at
		seen.add(next)
		at = next
	}
}

/** Whether a machine uses its own TCP / Tenths / Expose settings */
export function ownSettings(config, slot) {
	return config?.[`m${slot}_own`] === true
}

/**
 * The settings one machine uses, worked out from the connection page.
 * Workspace and cue list come from the machine it duplicates, if any.
 */
export function machineSettings(config, slot) {
	const root = duplicateRoot(config, slot)
	const own = ownSettings(config, slot)
	const pick = (id, fallback) => (config?.[id] === undefined ? fallback : config[id])
	return {
		slot,
		host: String(pick(`m${slot}_host`, '')).trim(),
		port: String(pick(`m${slot}_port`, '53000')).trim() || '53000',
		bonjour_host: slot <= BonjourSlots ? (config?.[`m${slot}_bonjour`] ?? null) : null,
		passcode: String(pick(`m${slot}_passcode`, '')),
		workspace: pick(`m${root}_workspace`, 'default') || 'default',
		cuelist: pick(`m${root}_cuelist`, 'default') || 'default',
		useTCP: own ? pick(`m${slot}_tcp`, true) !== false : pick('use_tcp', true) !== false,
		useTenths: own ? pick(`m${slot}_tenths`, false) === true : pick('use_tenths', false) === true,
		exposeVariables: own ? pick(`m${slot}_expose`, false) === true : pick('expose_vars', false) === true,
	}
}

/** A machine's own delay in ms (connection page) */
export function machineDelay(config, slot) {
	const parsed = parseDelay(config?.[`m${slot}_delay`] ?? '0')
	return parsed.ok ? parsed.ms : 0
}

// ---------------------------------------------------------------------------------------------
// Fields the 'Set connection settings' action can change

/** The connection-wide fields the action can change */
const GlobalSettable = [
	{ id: 'default_group', label: 'Default group', hint: 'A group name, "All", or a group number.' },
	{ id: 'legacy_target', label: 'Buttons from the official module go to', hint: '"machine 1" or "default group".' },
	{ id: 'use_tcp', label: 'Use TCP? (every machine)', hint: 'on or off.' },
	{ id: 'use_tenths', label: 'Use Tenths? (every machine)', hint: 'on or off.' },
	{ id: 'expose_vars', label: 'Expose cue name variables? (every machine)', hint: 'on or off.' },
	{ id: 'second_colour', label: 'Show second colour', hint: 'on or off.' },
	{ id: 'patch_match', label: 'Match patches by', hint: '"ID" or "name".' },
	{ id: 'copy_running', label: 'Copying: cues running on the target', hint: '"skip", "refuse" or "copy anyway".' },
	{ id: 'copy_confirm', label: 'Copying: confirm time (seconds)', hint: 'A number of seconds, 1 or more.' },
]

/** The per-machine fields the action can change */
const MachineSettable = [
	{ key: 'name', label: 'Name', hint: 'Any text, e.g. Main or Backup.' },
	{ key: 'host', label: 'Target Host/IP', hint: 'An IP address or host name.' },
	{ key: 'port', label: 'Target Port', hint: 'A port number, 1 to 65535.' },
	{ key: 'passcode', label: 'OSC Passcode', hint: 'The passcode, or "none" for no passcode.' },
	{ key: 'workspace', label: 'Workspace', hint: 'A workspace ID, or "default".' },
	{ key: 'cuelist', label: 'Cue List', hint: 'A cue list ID, or "default".' },
	{ key: 'delay', label: 'Delay time (ms)', hint: 'Milliseconds, 0 or more.' },
]

export function machineFieldIds(slot) {
	return MachineSettable.map((f) => `m${slot}_${f.key}`)
}

/** Every field the action can change, with its label and a hint about values */
export function settableFields(config) {
	const out = GlobalSettable.map((f) => ({ ...f }))
	for (let slot = 1; slot <= machineCount(config); slot++) {
		for (const f of MachineSettable) {
			out.push({ id: `m${slot}_${f.key}`, label: `${fixedName(slot)} ${f.label}`, hint: f.hint, slot, key: f.key })
		}
	}
	return out
}

const setId = (id) => `${id}_set`
const changeBackId = (id) => `${id}_back`
const SavedId = 'action_saved'

function onOff(text) {
	const t = text.toLowerCase()
	if (['on', 'yes', 'true', '1'].includes(t)) return { ok: true, value: true }
	if (['off', 'no', 'false', '0'].includes(t)) return { ok: true, value: false }
	return { ok: false, why: 'needs on or off' }
}

/** Check a value given to the action for one field; return what the config holds */
export function parseSetting(config, field, text) {
	const t = text.trim()
	if (field.key !== undefined) {
		switch (field.key) {
			case 'name':
				return { ok: true, value: t }
			case 'host':
				return /^[A-Za-z0-9.:%_-]+$/.test(t) ? { ok: true, value: t } : { ok: false, why: 'needs an IP address or host name' }
			case 'port': {
				const n = Number(t)
				return Number.isInteger(n) && n >= 1 && n <= 65535
					? { ok: true, value: String(n) }
					: { ok: false, why: 'needs a port number from 1 to 65535' }
			}
			case 'passcode':
				return { ok: true, value: t.toLowerCase() === 'none' ? '' : t }
			case 'workspace':
			case 'cuelist':
				return { ok: true, value: t === '' || t.toLowerCase() === 'default' ? 'default' : t }
			case 'delay': {
				const d = parseDelay(t)
				return d.ok ? { ok: true, value: String(d.ms) } : { ok: false, why: `needs milliseconds, 0 or more (${d.why})` }
			}
		}
	}
	switch (field.id) {
		case 'default_group': {
			const g = findGroup(config, t)
			return g === null ? { ok: false, why: 'needs a group name, "All" or a group number' } : { ok: true, value: g }
		}
		case 'legacy_target': {
			const l = t.toLowerCase().replace(/\s+/g, '')
			if (['machine1', 'm1', '1', 'f53ql1'].includes(l)) return { ok: true, value: 'm1' }
			if (['defaultgroup', 'default', 'group'].includes(l)) return { ok: true, value: 'default' }
			return { ok: false, why: 'needs "machine 1" or "default group"' }
		}
		case 'use_tcp':
		case 'use_tenths':
		case 'expose_vars':
		case 'second_colour':
			return onOff(t)
		case 'patch_match': {
			const l = t.toLowerCase()
			if (l === 'id') return { ok: true, value: 'id' }
			if (l === 'name') return { ok: true, value: 'name' }
			return { ok: false, why: 'needs ID or name' }
		}
		case 'copy_running': {
			const l = t.toLowerCase().replace(/\s+/g, '')
			if (['skip', 'refuse', 'copy', 'copyanyway'].includes(l)) return { ok: true, value: l === 'copyanyway' ? 'copy' : l }
			return { ok: false, why: 'needs skip, refuse or copy anyway' }
		}
		case 'copy_confirm': {
			const n = Number(t)
			return Number.isFinite(n) && n >= 1 ? { ok: true, value: n } : { ok: false, why: 'needs a number of seconds, 1 or more' }
		}
	}
	return { ok: false, why: "can't be set" }
}

/** 'all', 'g1'... from a typed group: "All", a group number or a group name */
export function findGroup(config, text) {
	const t = String(text ?? '').trim()
	if (t === '' || t.toLowerCase() === 'all') return 'all'
	const n = Number(t.replace(/^g/i, ''))
	if (Number.isInteger(n) && n >= 1 && n <= groupCount(config)) return `g${n}`
	for (let g = 1; g <= groupCount(config); g++) {
		if (groupName(config, g).toLowerCase() === t.toLowerCase()) return `g${g}`
	}
	return null
}

function savedValues(config) {
	try {
		const parsed = JSON.parse(config?.[SavedId] ?? '{}')
		return parsed && typeof parsed === 'object' ? parsed : {}
	} catch {
		return {}
	}
}

function storeSaved(config, saved) {
	if (Object.keys(saved).length > 0) config[SavedId] = JSON.stringify(saved)
	else delete config[SavedId]
}

/**
 * A config just saved from the connection page. A field the action has set keeps the action's
 * value unless its Change back tick is on; Change back brings back what was typed before.
 * @returns whether newConfig was changed (so it must be saved back)
 */
export function applyConnectionPage(oldConfig, newConfig) {
	const before = JSON.stringify(newConfig)
	const saved = savedValues(oldConfig)
	for (const field of settableFields(newConfig)) {
		const id = field.id
		const owned = oldConfig?.[setId(id)] === true
		if (owned && newConfig[changeBackId(id)] === true) {
			if (id in saved) newConfig[id] = saved[id]
			delete saved[id]
			newConfig[setId(id)] = false
		} else if (owned) {
			newConfig[id] = oldConfig[id]
			newConfig[setId(id)] = true
		} else {
			newConfig[setId(id)] = false
		}
		newConfig[changeBackId(id)] = false
	}
	storeSaved(newConfig, saved)
	return JSON.stringify(newConfig) !== before
}

/**
 * Values from the 'Set connection settings' action. Blank = leave alone; values that
 * don't fit are skipped and reported through warn.
 * @returns the new config, or null if nothing changed
 */
export function applyActionSettings(config, values, warn) {
	const next = { ...config }
	const saved = savedValues(config)
	let changed = false
	for (const field of settableFields(config)) {
		const text = String(values[field.id] ?? '').trim()
		if (text === '') continue
		const parsed = parseSetting(config, field, text)
		if (!parsed.ok) {
			warn(`Set connection settings: "${field.label}" ${parsed.why}, and "${text}" isn't. Left it as it was.`)
			continue
		}
		if (next[setId(field.id)] !== true) {
			saved[field.id] = config[field.id] ?? null
			next[setId(field.id)] = true
			changed = true
		}
		if (JSON.stringify(next[field.id]) !== JSON.stringify(parsed.value)) {
			next[field.id] = parsed.value
			changed = true
		}
	}
	if (!changed) return null
	storeSaved(next, saved)
	return next
}

/** What a field shows while an action has set it */
function shownValue(config, id) {
	const v = config?.[id]
	if (v === true) return 'on'
	if (v === false) return 'off'
	if (v === undefined || v === null || v === '') return 'blank'
	if (id.endsWith('_passcode')) return '(hidden)'
	return String(v)
}

/** A field that the action can take over: hidden while set, with a line showing the value and a Change back tick */
function lockable(config, field) {
	const set = setId(field.id)
	const visible = field.isVisibleExpression
	return [
		{
			...field,
			isVisibleExpression: visible === undefined ? `!$(options:${set})` : `(${visible}) && !$(options:${set})`,
		},
		{
			type: 'static-text',
			id: `${field.id}_locked`,
			label: field.label,
			width: Math.max(3, (field.width ?? 12) - 3),
			value: `${shownValue(config, field.id)} <i>(set by an action)</i>`,
			isVisibleExpression: visible === undefined ? `$(options:${set})` : `(${visible}) && $(options:${set})`,
		},
		{
			type: 'checkbox',
			id: changeBackId(field.id),
			label: 'Change back',
			width: 3,
			default: false,
			tooltip:
				"Set by a 'Set connection settings' action. Tick it and Save to go back to the value typed here before.",
			isVisibleExpression: visible === undefined ? `$(options:${set})` : `(${visible}) && $(options:${set})`,
		},
		{
			type: 'checkbox',
			id: set,
			label: 'Set by an action',
			width: 3,
			default: false,
			isVisibleExpression: 'false',
		},
	]
}

const onOffChoices = [
	{ id: true, label: 'On' },
	{ id: false, label: 'Off' },
]

/**
 * The connection page.
 * @param {object} config - the config in use (for the values of fields set by an action)
 * @param {(slot: number) => {workspaces: {id: string, label: string}[], cueLists: {id: string, label: string}[]}} lists
 *   - the workspaces and cue lists each machine has reported
 */
export function GetConfigFields(config, lists) {
	const mCount = machineCount(config)
	const gCount = groupCount(config)
	const fields = [
		{
			type: 'static-text',
			id: 'info',
			width: 12,
			label: 'Information',
			value:
				'Controls <a href="https://qlab.app" target="_new">QLab</a> by Figure 53, on as many Macs as you like from one connection: ' +
				'a main, a backup, side screens and so on. Each Mac is a <b>machine</b> with a fixed name (F53QL1, F53QL2...) used in its ' +
				'variables, and a name of your own (Main, Backup...) shown everywhere else. ' +
				'Machines go in <b>groups</b> with a priority order; a button fires the top connected machine of its group straight away ' +
				'and the others after their delay. If the top one is offline, the next connected one steps up.' +
				'<br>Feedback and variables require TCP<br>which will increase network traffic.' +
				'<br>Want a button, a trigger or a variable to change a setting? Use the <b>Set connection settings</b> action. ' +
				'Anything it sets shows up here with a <b>Change back</b> tick.',
		},
		{
			type: 'static-text',
			id: 'crew',
			width: 12,
			label: 'Part of the crew',
			value: CrewNotice,
		},
		{
			type: 'number',
			id: 'machine_count',
			label: 'Number of QLab machines',
			width: 6,
			min: 1,
			max: MaxCount,
			default: DefaultMachineCount,
			tooltip:
				'How many QLab Macs this connection talks to (1 or more, default 3; the field stops at 9999). ' +
				'Raise it, press Save, then close and reopen this page to see the new machines. ' +
				'Lowering it removes the last machines; their settings are kept in case you raise it again.',
		},
		{
			type: 'number',
			id: 'group_count',
			label: 'Number of groups',
			width: 6,
			min: 0,
			max: MaxCount,
			default: DefaultGroupCount,
			tooltip:
				'How many groups of machines you want, as well as the built-in group "All" (default 1). ' +
				'Raise it, press Save, then close and reopen this page to see the new groups.',
		},
		...lockable(config, {
			type: 'dropdown',
			id: 'default_group',
			label: 'Default group',
			width: 6,
			default: 'all',
			choices: [{ id: 'all', label: 'All (every machine, in slot order)' }, ...groupChoices(config)],
			tooltip:
				'Where an action or feedback goes when its Target is "Default group". ' +
				'Default: All (every machine, top = the lowest-numbered connected machine).',
		}),
		...lockable(config, {
			type: 'dropdown',
			id: 'legacy_target',
			label: 'Buttons from the official module go to',
			width: 6,
			default: 'm1',
			choices: [
				{ id: 'm1', label: 'Machine 1 (F53QL1) only' },
				{ id: 'default', label: 'The default group' },
			],
			tooltip:
				"Buttons made with the official QLab module have no Target. They go to machine 1 (default), as they always did, " +
				'or to the default group if you pick that. Their Target field shows "Old button: as the connection page says".',
		}),
		{
			type: 'static-text',
			id: 'shared_head',
			width: 12,
			label: 'Settings for every machine',
			value:
				'Used by every machine that doesn\'t have "Own TCP / Tenths / Expose settings" ticked below.',
		},
		...lockable(config, {
			type: 'checkbox',
			label: 'Use TCP? (every machine)',
			id: 'use_tcp',
			width: 4,
			tooltip:
				'Use TCP instead of UDP. Required for feedbacks and variables. On (default): two-way, feedback and ' +
				'variables work. Off: UDP, commands only (always to port 53000), and a machine counts as connected as soon as it has a host.',
			default: true,
		}),
		...lockable(config, {
			type: 'checkbox',
			label: 'Use Tenths? (every machine)',
			id: 'use_tenths',
			width: 4,
			isVisibleExpression: '$(options:use_tcp)',
			tooltip:
				'Show .1 second resolution for cue remaining timer? Otherwise offset countdown by +1 second. Requires TCP. ' +
				'On: the countdown shows tenths in its last 5 seconds and the running cue is asked for every 100 ms. ' +
				'Off (default): about once a second, and the countdown is rounded up (4.7 s left shows 5). Companion only; QLab is unchanged.',
			default: false,
		}),
		...lockable(config, {
			type: 'checkbox',
			label: 'Expose cue name variables? (every machine)',
			id: 'expose_vars',
			width: 4,
			isVisibleExpression: '$(options:use_tcp)',
			tooltip:
				'Variables for the name of each cue number and cue ID are normally hidden in the Variable List. ' +
				'Enabling this will allow them to be searched in the list but may also cause excessive clutter. Default: off.',
			default: false,
		}),
		...lockable(config, {
			type: 'dropdown',
			id: 'second_colour',
			label: 'Show second colour',
			width: 4,
			default: true,
			choices: onOffChoices,
			tooltip:
				'QLab 5 cues with "use second colour" switch to their second colour once they start. On (default): ' +
				'colour feedbacks follow that, like QLab does. Off: they always show the first colour. Each colour feedback can override this.',
		}),
		...lockable(config, {
			type: 'dropdown',
			id: 'patch_match',
			label: 'Match patches by',
			width: 4,
			default: 'id',
			choices: [
				{ id: 'id', label: 'ID (keeps working if the patch is renamed)' },
				{ id: 'name', label: 'Name' },
			],
			tooltip:
				'How the audio and video patch feedbacks compare a cue\'s patch with the one picked on the button. ' +
				'ID (default): QLab\'s unique ID, so renaming a patch in QLab breaks nothing. Name: the patch name, so a patch with the same ' +
				'name on another machine matches too. Each feedback can override this.',
		}),
		{
			type: 'static-text',
			id: 'spacer_patch',
			width: 4,
			label: '',
			value: '',
		},
		...lockable(config, {
			type: 'dropdown',
			id: 'copy_running',
			label: 'Copying: cues running on the target',
			width: 6,
			default: 'skip',
			choices: [
				{ id: 'skip', label: 'Skip running cues (default)' },
				{ id: 'refuse', label: "Refuse: don't copy while anything is running" },
				{ id: 'copy', label: 'Copy anyway' },
			],
			tooltip:
				'What a cue copy does when cues are running on the machine it copies to. Skip (default): copies everything else ' +
				'and leaves running cues alone. Refuse: copies nothing while anything is running. Copy anyway: changes running cues too. ' +
				'Each copy action can override this.',
		}),
		...lockable(config, {
			type: 'number',
			id: 'copy_confirm',
			label: 'Copying: confirm time (seconds)',
			width: 6,
			min: 1,
			max: 600,
			default: 5,
			tooltip:
				'Every copy needs a second press. After the first press the button asks to confirm; press again within this many ' +
				'seconds (default 5) to copy. Otherwise the prompt goes away and nothing is copied.',
		}),
	]

	for (let g = 1; g <= gCount; g++) {
		const problems = groupMemberProblems(config, g)
		fields.push(
			{
				type: 'static-text',
				id: `g${g}_head`,
				width: 12,
				label: `Group ${g}`,
				value:
					problems.length === 0
						? ''
						: `<b>Not machines on this connection, left out:</b> ${problems.join(', ')}`,
			},
			{
				type: 'textinput',
				id: `g${g}_name`,
				label: 'Group name',
				width: 4,
				default: g === 1 ? 'Show' : `Group ${g}`,
				tooltip: 'Any name, shown in the Target dropdowns (e.g. Show, Side screens). Default: Show for group 1.',
			},
			{
				type: 'textinput',
				id: `g${g}_members`,
				label: 'Machines, in priority order',
				width: 8,
				default: g === 1 ? '1, 2' : '',
				tooltip:
					'Machine slot numbers, highest priority first, separated by commas: "1, 2" means F53QL1 is the top machine and ' +
					'F53QL2 steps up when F53QL1 is offline. Numbers that aren\'t machines are left out and shown above. Default for group 1: 1, 2.',
			},
		)
	}

	for (let slot = 1; slot <= mCount; slot++) {
		const own = lists?.(slot) ?? { workspaces: [], cueLists: [] }
		const p = (k) => `m${slot}_${k}`
		const bonjour = slot <= BonjourSlots
		const manual = bonjour ? `!$(options:${p('bonjour')})` : undefined
		const notDup = `$(options:${p('dup')}) == 'none'`
		fields.push({
			type: 'static-text',
			id: p('head'),
			width: 12,
			label: `Machine ${fixedName(slot)}`,
			value: `Variables for this machine start with <b>${fixedName(slot).toLowerCase()}_</b>, e.g. $(…:${fixedName(slot).toLowerCase()}_r_name).`,
		})
		fields.push(
			...lockable(config, {
				type: 'textinput',
				id: p('name'),
				label: 'Name',
				width: 6,
				default: defaultMachineName(slot),
				tooltip:
					`A name of your own for ${fixedName(slot)}, e.g. Main, Backup, Side screens. Shown in dropdowns, the Target field, ` +
					`logs and status. Renaming it breaks nothing: buttons and variables use the fixed name ${fixedName(slot)}. ` +
					`Default: ${defaultMachineName(slot)}.`,
			}),
		)
		if (bonjour) {
			fields.push({
				type: 'bonjour-device',
				id: p('bonjour'),
				label: 'QLab Computer',
				width: 6,
				tooltip:
					'QLab computers found on the network. Select Manual to enter Host/IP and Port. ' +
					`Only machines 1 to ${BonjourSlots} have this list; the rest are typed in.`,
			})
		} else {
			fields.push({ type: 'static-text', id: p('nobonjour'), width: 6, label: 'QLab Computer', value: 'Typed in below (the network list is on machines 1 to 8 only).' })
		}
		fields.push(
			...lockable(config, {
				type: 'textinput',
				id: p('host'),
				label: 'Target Host/IP',
				width: 6,
				default: '',
				isVisibleExpression: manual,
				tooltip: 'The Hostname or IP of the computer running QLab. Blank: this machine is not used.',
			}),
			...lockable(config, {
				type: 'textinput',
				id: p('port'),
				label: 'Target Port',
				width: 6,
				default: '53000',
				isVisibleExpression: manual,
				tooltip: 'Port number configured on QLab to access the workspace (TCP). Default: 53000.',
			}),
			...lockable(config, {
				type: 'textinput',
				id: p('passcode'),
				label: 'OSC Passcode',
				width: 6,
				default: '',
				tooltip:
					'The passcode to control QLab. Leave blank if not needed. This is almost always required for QLab5. ' +
					'Cue copying to this machine needs a passcode with Edit access.',
			}),
			{
				type: 'dropdown',
				id: p('dup'),
				label: 'Workspace and cue list',
				width: 6,
				default: 'none',
				choices: [
					{ id: 'none', label: "This machine's own (below)" },
					...range(mCount)
						.filter((n) => n !== slot)
						.map((n) => ({ id: `m${n}`, label: `Duplicate machine ${machineLabel(config, n)}` })),
				],
				tooltip:
					"This machine's own (default): pick its workspace and cue list below. Duplicate machine X: always use machine X's " +
					'workspace and cue list, and follow it whenever X changes. Handy for a backup running the same show file.',
			},
			...lockable(config, {
				type: 'dropdown',
				id: p('workspace'),
				label: 'Workspace',
				width: 6,
				default: 'default',
				isVisibleExpression: notDup,
				choices: [{ id: 'default', label: 'Default Workspace' }, ...own.workspaces],
				tooltip:
					'Select a target workspace (or Default/selected). The list fills in once this machine has connected; ' +
					'Save and reopen the page to see it.',
			}),
			...lockable(config, {
				type: 'dropdown',
				id: p('cuelist'),
				label: 'Cue List',
				width: 6,
				default: 'default',
				isVisibleExpression: notDup,
				choices: [{ id: 'default', label: 'Default Cue List' }, ...own.cueLists],
				tooltip:
					'Specific Cue List for Play Head control (or use Default/selected). The list fills in once this machine has connected.',
			}),
			...lockable(config, {
				type: 'dropdown',
				id: p('delay'),
				label: 'Delay time (ms)',
				width: 6,
				default: '0',
				allowCustom: true,
				choices: delayChoices(false),
				tooltip:
					'How long after a button press this machine fires, in milliseconds, when it is not the top connected machine of the ' +
					'group the button targets (the top one always fires straight away). Pick one or type any number: 0 or more, no upper limit. ' +
					'Negative numbers and text are not accepted (logged, and 0 is used). Default: 0 (no delay). Each action can override it.',
			}),
			{
				type: 'checkbox',
				id: p('own'),
				label: 'Own TCP / Tenths / Expose settings',
				width: 6,
				default: false,
				tooltip:
					'Off (default): this machine uses the "every machine" settings above. On: it uses the three below instead.',
			},
			{
				type: 'checkbox',
				id: p('tcp'),
				label: 'Use TCP?',
				width: 4,
				default: true,
				isVisibleExpression: `$(options:${p('own')})`,
				tooltip: 'Use TCP instead of UDP for this machine. Required for feedbacks and variables. Default: on.',
			},
			{
				type: 'checkbox',
				id: p('tenths'),
				label: 'Use Tenths?',
				width: 4,
				default: false,
				isVisibleExpression: `$(options:${p('own')}) && $(options:${p('tcp')})`,
				tooltip: 'Show .1 second resolution for cue remaining timer? Otherwise offset countdown by +1 second. Requires TCP. Default: off.',
			},
			{
				type: 'checkbox',
				id: p('expose'),
				label: 'Expose cue name variables?',
				width: 4,
				default: false,
				isVisibleExpression: `$(options:${p('own')}) && $(options:${p('tcp')})`,
				tooltip: 'Show the per-cue name variables in the Variable List for this machine. May cause clutter. Default: off.',
			},
		)
	}
	return fields
}

export function groupChoices(config) {
	const out = []
	for (let g = 1; g <= groupCount(config); g++) out.push({ id: `g${g}`, label: `Group: ${groupName(config, g)}` })
	return out
}

export function range(n) {
	return Array.from({ length: n }, (_, i) => i + 1)
}

/**
 * Fill in anything missing and tidy what's there, so the rest of the module can trust the config.
 * Settings for machines and groups beyond the counts are kept (in case the count goes up again).
 */
export function validateConfig(config) {
	config.machine_count = machineCount(config)
	config.group_count = groupCount(config)
	if (config.default_group === undefined) config.default_group = 'all'
	if (config.legacy_target === undefined) config.legacy_target = 'm1'
	if (config.use_tcp === undefined) config.use_tcp = true
	if (config.use_tenths === undefined) config.use_tenths = false
	if (config.expose_vars === undefined) config.expose_vars = false
	if (config.second_colour === undefined) config.second_colour = true
	if (config.patch_match === undefined) config.patch_match = 'id'
	if (config.copy_running === undefined) config.copy_running = 'skip'
	if (config.copy_confirm === undefined) config.copy_confirm = 5
	for (let g = 1; g <= config.group_count; g++) {
		if (config[`g${g}_name`] === undefined) config[`g${g}_name`] = g === 1 ? 'Show' : `Group ${g}`
		if (config[`g${g}_members`] === undefined) config[`g${g}_members`] = g === 1 ? '1, 2' : ''
	}
	for (let slot = 1; slot <= config.machine_count; slot++) {
		const p = (k) => `m${slot}_${k}`
		if (config[p('name')] === undefined) config[p('name')] = defaultMachineName(slot)
		if (config[p('host')] === undefined) config[p('host')] = ''
		if (config[p('port')] === undefined) config[p('port')] = '53000'
		if (config[p('passcode')] === undefined) config[p('passcode')] = ''
		if (config[p('dup')] === undefined) config[p('dup')] = 'none'
		if (config[p('workspace')] === undefined) config[p('workspace')] = 'default'
		if (config[p('cuelist')] === undefined) config[p('cuelist')] = 'default'
		if (config[p('delay')] === undefined) config[p('delay')] = '0'
		if (config[p('own')] === undefined) config[p('own')] = false
		if (config[p('tcp')] === undefined) config[p('tcp')] = true
		if (config[p('tenths')] === undefined) config[p('tenths')] = false
		if (config[p('expose')] === undefined) config[p('expose')] = false
	}
	if (findGroup(config, config.default_group) === null) config.default_group = 'all'
	return config
}
