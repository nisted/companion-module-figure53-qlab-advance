// QLab Rebel: the official module's presets (base 1.x style) as base 2.x presets, with every
// option filled (Companion 5 skips an action or feedback with a blank option), plus the Rebel's own.
import { combineRgb } from '@companion-module/base'
import { optionDefaults } from './options.js'

/** Section order and descriptions (official categories first, then the Rebel's) */
const Sections = [
	{ id: 'CueList', name: 'CueList', description: 'GO, stop, pause and moving the playhead.' },
	{ id: 'Edit', name: 'Edit', description: 'Change cue settings: times, colours, flags, arming.' },
	{ id: 'Audio Level', name: 'Audio Level', description: 'Adjust audio levels of the selected cue.' },
	{ id: 'Patches', name: 'Patches', description: 'Show the audio and video patch of a cue.' },
	{ id: 'Workspace', name: 'Workspace', description: 'Workspace modes and overrides.' },
	{
		id: 'Machines',
		name: 'Machines',
		description: 'Which QLab machines are connected, and copying cues between machines.',
	},
]

/**
 * @param {object} legacy - the official module's preset map (type 'button', category, steps, feedbacks)
 * @param {object} actions - the action definitions in use (with Target and Delay)
 * @param {object} feedbacks - the feedback definitions in use (with Target)
 * @returns {{structure: object[], presets: object}}
 */
export function convertPresets(legacy, actions, feedbacks) {
	const presets = {}
	const bySection = new Map()
	for (const [id, p] of Object.entries(legacy)) {
		const section = p.category ?? 'Other'
		if (!bySection.has(section)) bySection.set(section, [])
		bySection.get(section).push(id)
		presets[id] = {
			type: 'simple',
			name: p.name,
			style: { ...p.style, size: p.style?.size ?? 'auto', text: p.style?.text ?? '' },
			...(p.previewStyle ? { previewStyle: p.previewStyle } : {}),
			...(p.options ? { options: p.options } : {}),
			steps: (p.steps ?? []).map((step) => fillStep(step, actions)),
			feedbacks: (p.feedbacks ?? []).filter((f) => feedbacks[f.feedbackId]).map((f) => fillFeedback(f, feedbacks)),
		}
	}
	const structure = []
	const known = new Set(Sections.map((s) => s.id))
	for (const s of Sections) {
		if (bySection.has(s.id)) structure.push({ id: s.id, name: s.name, description: s.description, definitions: bySection.get(s.id) })
	}
	for (const [section, ids] of bySection) {
		if (!known.has(section)) structure.push({ id: section, name: section, definitions: ids })
	}
	return { structure, presets }
}

function fillStep(step, actions) {
	const out = {}
	for (const [key, list] of Object.entries(step)) {
		if (Array.isArray(list)) out[key] = list.filter((a) => actions[a.actionId]).map((a) => fillAction(a, actions))
		else out[key] = list
	}
	if (!out.down) out.down = []
	if (!out.up) out.up = []
	return out
}

function fillAction(a, actions) {
	const def = actions[a.actionId]
	return { ...a, options: { ...optionDefaults(def.options), ...normalise(a.options, def.options) } }
}

function fillFeedback(f, feedbacks) {
	const def = feedbacks[f.feedbackId]
	const out = { ...f, options: { ...optionDefaults(def.options), ...normalise(f.options, def.options) } }
	if (def.type === 'boolean' && !out.style) out.style = { ...def.defaultStyle }
	if (def.type !== 'boolean') {
		delete out.style
		delete out.isInverted
	}
	return out
}

/** Preset values in the type each field holds (the official presets use 1 for '1' and so on) */
function normalise(values, options) {
	const out = { ...(values ?? {}) }
	for (const o of options) {
		if (!(o.id in out)) continue
		if (o.type === 'textinput') out[o.id] = String(out[o.id])
		if (o.type === 'dropdown' && !o.allowCustom) {
			const match = o.choices.find((c) => String(c.id) === String(out[o.id]))
			if (match) out[o.id] = match.id
		}
	}
	return out
}

/**
 * The Rebel's own presets.
 * @param {object} host - the rebel connection (label, config, machine list)
 */
export function rebelPresets(host) {
	const label = host.label
	const presets = {}
	const machines = host.machineSlots()
	const patchIds = []
	presets['patch-audio-selected'] = {
		type: 'simple',
		name: 'Selected cue audio patch',
		style: {
			text: `Audio patch\\n$(${label}:s_patch)`,
			size: '14',
			color: combineRgb(255, 255, 255),
			bgcolor: combineRgb(0, 0, 0),
		},
		steps: [{ down: [], up: [] }],
		feedbacks: [],
	}
	presets['patch-video-selected'] = {
		type: 'simple',
		name: 'Selected cue video patch',
		style: {
			text: `Video patch\\n$(${label}:s_vpatch)`,
			size: '14',
			color: combineRgb(255, 255, 255),
			bgcolor: combineRgb(0, 0, 0),
		},
		steps: [{ down: [], up: [] }],
		feedbacks: [],
	}
	patchIds.push('patch-audio-selected', 'patch-video-selected')

	const machineIds = []
	for (const slot of machines) {
		const id = `machine-status-${slot}`
		const fixed = `F53QL${slot}`
		presets[id] = {
			type: 'simple',
			name: `${fixed} status`,
			style: {
				text: `${fixed}\\n$(${label}:${fixed.toLowerCase()}_name)\\n$(${label}:${fixed.toLowerCase()}_status)`,
				size: '14',
				color: combineRgb(255, 255, 255),
				bgcolor: combineRgb(102, 0, 0),
			},
			steps: [{ down: [], up: [] }],
			feedbacks: [
				{
					feedbackId: 'machine_status',
					options: { machine: `m${slot}`, state: 'connected' },
					style: { bgcolor: combineRgb(0, 102, 0), color: combineRgb(255, 255, 255) },
				},
				{
					feedbackId: 'machine_status',
					options: { machine: `m${slot}`, state: 'top' },
					style: { bgcolor: combineRgb(0, 153, 0), color: combineRgb(255, 255, 255) },
				},
			],
		}
		machineIds.push(id)
	}
	if (machines.length >= 2) {
		presets['copy-1-2'] = {
			type: 'simple',
			name: 'Copy cues F53QL1 to F53QL2 (press twice)',
			style: {
				text: 'Copy\\nQL1 → QL2\\n$(' + label + ':copy_prompt)',
				size: '7',
				color: combineRgb(255, 255, 255),
				bgcolor: combineRgb(0, 0, 0),
			},
			steps: [
				{
					down: [
						{
							actionId: 'copy_cues',
							options: { from: 'm1', to: 'm2' },
						},
					],
					up: [],
				},
			],
			feedbacks: [
				{
					feedbackId: 'copy_confirm',
					options: {},
					style: { bgcolor: combineRgb(204, 102, 0), color: combineRgb(255, 255, 255) },
				},
				{
					feedbackId: 'copy_busy',
					options: {},
					style: { bgcolor: combineRgb(0, 0, 153), color: combineRgb(255, 255, 255) },
				},
			],
		}
		machineIds.push('copy-1-2')
	}
	return {
		presets,
		sections: { Patches: patchIds, Machines: machineIds },
	}
}
