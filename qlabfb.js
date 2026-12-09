// QLab Rebel: one Companion connection for several QLab machines.
// Fork of the official Figure 53 QLab module (bitfocus/companion-module-figure53-qlab-advance).
// Each QLab Mac is a QLabMachine (machine.js: the official module's connection code); this file
// holds them together: groups, targets and delays, the main variables, and Companion's definitions.
import { InstanceBase, InstanceStatus, combineRgb } from '@companion-module/base'
import { compileActionDefinitions } from './actions.js'
import { compileFeedbackDefinitions } from './feedbacks.js'
import { compilePresetDefinitions } from './presets.js'
import { compileVariableDefinition } from './variables.js'
import { UpgradeScripts } from './upgrades.js'
import { QLabMachine } from './machine.js'
import {
	GetConfigFields,
	applyActionSettings,
	applyConnectionPage,
	delayChoices,
	fixedName,
	friendlyName,
	groupCount,
	groupName,
	machineCount,
	machineLabel,
	machineSettings,
	range,
	settableFields,
	validateConfig,
} from './rebel/config.js'
import { firingPlan, followSlot, groupTops, targetChoices } from './rebel/targets.js'
import { convertOptions, legacyContext, textOptions } from './rebel/options.js'
import { addTooltips } from './rebel/tooltips.js'
import { convertPresets, rebelPresets } from './rebel/presets.js'
import { copyCues } from './rebel/copy.js'

export { UpgradeScripts }

/** Batch Companion updates (variables, feedback checks) this long, in ms */
const BatchMs = 15
/** Rebuild the action/feedback/preset lists this long after the last change, in ms */
const RedefineMs = 500

export default class QLabRebel extends InstanceBase {
	constructor(internal) {
		super(internal)
		// per-cue variables come and go with the workspace, as in the official module
		this.instanceOptions.disableVariableValidation = true
		/** @type {Map<number, QLabMachine>} */
		this.machines = new Map()
		/** each machine's variable values, by machine slot, without the prefix */
		this.published = new Map()
		/** each machine's variable definitions (from the official code), by slot */
		this.machineDefs = new Map()
		/** compiled official action/feedback definitions, by slot (callbacks bound to that machine) */
		this.compiled = new Map()
		this.followed = 0
		this.pendingVars = {}
		this.pendingChecks = new Set()
		this.copyPending = new Map()
		this.copyBusy = false
		this.config = {}
	}

	// ---- Companion lifecycle ----

	async init(config) {
		this.config = validateConfig({ ...config })
		this.startMachines()
		this.defineAll()
		this.updateOverallStatus()
	}

	async configUpdated(config) {
		const next = validateConfig({ ...config })
		if (applyConnectionPage(this.config, next)) this.saveConfig(next)
		this.useConfig(next)
	}

	async destroy() {
		for (const m of this.machines.values()) m.stop()
		this.machines.clear()
		clearTimeout(this.varTimer)
		clearTimeout(this.checkTimer)
		clearTimeout(this.redefineTimer)
		clearTimeout(this.varDefTimer)
		for (const p of this.copyPending.values()) clearTimeout(p.timer)
	}

	getConfigFields() {
		return GetConfigFields(this.config, (slot) => this.machineLists(slot))
	}

	/** Start using a config: restart only the machines whose settings changed */
	useConfig(next) {
		const old = this.config
		this.config = next
		const count = machineCount(next)
		for (const [slot, m] of this.machines) {
			if (slot > count) {
				m.stop()
				this.machines.delete(slot)
				this.clearMachineVars(slot)
			}
		}
		for (let slot = 1; slot <= count; slot++) {
			const before = JSON.stringify(machineSettings(old, slot))
			const after = JSON.stringify(machineSettings(next, slot))
			if (!this.machines.has(slot)) this.startMachine(slot)
			else if (before !== after) {
				this.machines.get(slot).stop()
				this.startMachine(slot)
			}
		}
		this.refollow(true)
		this.defineAll()
		this.updateOverallStatus()
	}

	startMachines() {
		for (let slot = 1; slot <= machineCount(this.config); slot++) this.startMachine(slot)
		this.refollow(true)
	}

	startMachine(slot) {
		const m = new QLabMachine(this.machineHost(), slot)
		this.machines.set(slot, m)
		this.compiled.delete(slot)
		m.start(machineSettings(this.config, slot))
	}

	machineSlots() {
		return range(machineCount(this.config))
	}

	isConnected(slot) {
		return !!this.machines.get(slot)?.isConnected
	}

	/** Workspaces and cue lists a machine reported, for the connection page */
	machineLists(slot) {
		const m = this.machines.get(slot)
		if (!m) return { workspaces: [], cueLists: [] }
		return {
			workspaces: Object.keys(m.wsList ?? {}).map((id) => ({ id, label: `${m.wsList[id].displayName} (${id})` })),
			cueLists: Object.keys(m.cueList ?? {}).map((id) => ({ id, label: `${m.wsCues[id]?.qName ?? id} (${id})` })),
		}
	}

	// ---- what the machines call (see machine.js) ----

	machineHost() {
		return {
			machineVars: (m, values) => this.machineVars(m, values),
			machineVarDefs: (m, defs) => this.machineVarDefs(m, defs),
			machineFeedbacks: (m, ids) => this.queueChecks(ids),
			machineStatus: (m) => this.machineStatusChanged(m),
			machineLog: (m, level, message) => this.log(level, `${machineLabel(this.config, m.slot)}: ${message}`),
			machineListsChanged: (m) => {
				this.compiled.delete(m.slot)
				this.redefineSoon()
			},
			oscSend: (host, port, path, args) => this.oscSend(host, port, path, args),
			secondColourDefault: () => this.config.second_colour !== false,
			patchMatchDefault: () => (this.config.patch_match === 'name' ? 'name' : 'id'),
		}
	}

	machineVars(m, values) {
		if (this.machines.get(m.slot) !== m) return
		let store = this.published.get(m.slot)
		if (!store) this.published.set(m.slot, (store = new Map()))
		const prefix = fixedName(m.slot).toLowerCase() + '_'
		for (const [k, v] of Object.entries(values)) {
			if (v === undefined) store.delete(k)
			else store.set(k, v)
			this.pendingVars[prefix + k] = v
			if (m.slot === this.followed) this.pendingVars[k] = v
		}
		this.flushVarsSoon()
	}

	machineVarDefs(m, defs) {
		if (this.machines.get(m.slot) !== m) return
		this.machineDefs.set(m.slot, defs)
		this.redefineVariablesSoon()
	}

	machineStatusChanged(m) {
		if (this.machines.get(m.slot) !== m) return
		this.refollow(false)
		this.publishMachineStatus()
		this.updateOverallStatus()
		// feedbacks follow the top connected machine: a change of top means any feedback may differ
		this.queueChecks([])
	}

	clearMachineVars(slot) {
		const store = this.published.get(slot)
		if (!store) return
		const prefix = fixedName(slot).toLowerCase() + '_'
		for (const k of store.keys()) this.pendingVars[prefix + k] = undefined
		this.published.delete(slot)
		this.machineDefs.delete(slot)
		this.flushVarsSoon()
	}

	/** The main (unprefixed) variables follow the top connected machine of the default group */
	refollow(force) {
		const slot = followSlot(this.config, (s) => this.isConnected(s), 'default')
		if (slot === this.followed && !force) return
		const oldStore = this.published.get(this.followed) ?? new Map()
		const newStore = this.published.get(slot) ?? new Map()
		for (const k of oldStore.keys()) if (!newStore.has(k)) this.pendingVars[k] = undefined
		for (const [k, v] of newStore) this.pendingVars[k] = v
		const changed = slot !== this.followed
		this.followed = slot
		this.pendingVars.follow = slot ? fixedName(slot) : ''
		this.pendingVars.follow_name = slot ? friendlyName(this.config, slot) : ''
		this.flushVarsSoon()
		if (changed) {
			this.redefineVariablesSoon()
			this.redefineSoon()
		}
	}

	publishMachineStatus() {
		const tops = groupTops(this.config, (s) => this.isConnected(s))
		const topOf = new Map()
		for (const [g, slot] of Object.entries(tops)) {
			if (!slot || !this.isConnected(slot)) {
				this.pendingVars[`${g}_top`] = ''
				this.pendingVars[`${g}_top_name`] = ''
				continue
			}
			const name = g === 'all' ? 'All' : groupName(this.config, Number(g.slice(1)))
			if (!topOf.has(slot)) topOf.set(slot, [])
			topOf.get(slot).push(name)
			this.pendingVars[`${g}_top`] = fixedName(slot)
			this.pendingVars[`${g}_top_name`] = friendlyName(this.config, slot)
		}
		for (const slot of this.machineSlots()) {
			const m = this.machines.get(slot)
			const p = fixedName(slot).toLowerCase()
			let status
			if (!m || !m.host) status = 'Not set up'
			else if (!m.isConnected) status = 'Offline'
			else if (topOf.has(slot)) status = `Top of ${topOf.get(slot).join(', ')}`
			else status = 'Connected'
			this.pendingVars[`${p}_status`] = status
			this.pendingVars[`${p}_name`] = friendlyName(this.config, slot)
			this.pendingVars[`${p}_host`] = m?.host ?? ''
		}
		this.flushVarsSoon()
	}

	updateOverallStatus() {
		const set = this.machineSlots().filter((s) => this.machines.get(s)?.host)
		if (set.length === 0) {
			this.updateStatus(InstanceStatus.BadConfig, 'No QLab machine set up yet')
			return
		}
		const down = set.filter((s) => !this.isConnected(s))
		const why = () =>
			down.map((s) => `${machineLabel(this.config, s)}: ${this.machines.get(s)?.statusMessage || 'offline'}`).join('\n')
		if (down.length === 0) {
			this.updateStatus(InstanceStatus.Ok, set.length === 1 ? 'Connected' : `All ${set.length} machines connected`)
		} else if (down.length === set.length) {
			const failed = set.some((s) => this.machines.get(s)?.status === InstanceStatus.ConnectionFailure)
			this.updateStatus(failed ? InstanceStatus.ConnectionFailure : InstanceStatus.Connecting, why())
		} else {
			this.updateStatus(InstanceStatus.UnknownWarning, why())
		}
	}

	flushVarsSoon() {
		if (this.varTimer !== undefined) return
		this.varTimer = setTimeout(() => {
			this.varTimer = undefined
			const values = this.pendingVars
			this.pendingVars = {}
			if (Object.keys(values).length > 0) this.setVariableValues(values)
		}, BatchMs)
	}

	/** Feedback checks, batched. An empty list means every feedback. */
	queueChecks(ids) {
		if (ids.length === 0) this.pendingChecks.add('*')
		for (const id of ids) this.pendingChecks.add(id)
		if (this.checkTimer !== undefined) return
		this.checkTimer = setTimeout(() => {
			this.checkTimer = undefined
			const list = [...this.pendingChecks]
			this.pendingChecks.clear()
			if (list.includes('*')) this.checkAllFeedbacks()
			else {
				const known = list.filter((id) => this.feedbackIds?.has(id))
				if (known.length > 0) this.checkFeedbacks(...known)
			}
		}, BatchMs)
	}

	redefineSoon() {
		clearTimeout(this.redefineTimer)
		this.redefineTimer = setTimeout(() => this.defineAll(), RedefineMs)
	}

	redefineVariablesSoon() {
		clearTimeout(this.varDefTimer)
		this.varDefTimer = setTimeout(() => this.defineVariables(), RedefineMs)
	}

	// ---- definitions ----

	/** The official module's definitions, compiled for one machine (callbacks act on that machine) */
	compiledFor(slot) {
		let c = this.compiled.get(slot)
		if (!c) {
			const m = this.machines.get(slot)
			c = { actions: compileActionDefinitions(m), feedbacks: compileFeedbackDefinitions(m) }
			this.compiled.set(slot, c)
		}
		return c
	}

	/** The machine whose lists fill the dropdowns: the one the main variables follow, else machine 1 */
	listSlot() {
		return this.machines.has(this.followed) ? this.followed : 1
	}

	defineAll() {
		clearTimeout(this.redefineTimer)
		if (!this.machines.has(this.listSlot())) return
		const actions = this.actionDefinitions()
		const feedbacks = this.feedbackDefinitions()
		this.setActionDefinitions(actions)
		this.setFeedbackDefinitions(feedbacks)
		this.feedbackIds = new Set(Object.keys(feedbacks))
		this.defineVariables()
		this.definePresets(actions, feedbacks)
		this.publishMachineStatus()
		this.queueChecks([])
	}

	targetOption(tooltip) {
		return {
			type: 'dropdown',
			label: 'Target',
			id: 'target',
			default: 'default',
			choices: targetChoices(this.config),
			tooltip:
				tooltip ??
				'Which QLab machine(s) this goes to. Default group (default): the group picked on the connection page. ' +
					'A group: its top connected machine fires straight away, the others after their delay; if the top one is offline the ' +
					"next connected one steps up. A machine: that machine only. As an expression it can also be a group name, a machine's " +
					'own name, or its fixed name (F53QL2).',
		}
	}

	actionDefinitions() {
		const base = this.compiledFor(this.listSlot()).actions
		const out = {}
		for (const [id, def] of Object.entries(base)) {
			const options = addTooltips(convertOptions(def.options ?? []), 'action', id, def.name)
			out[id] = {
				name: def.name,
				description: def.description,
				options: [
					...options,
					this.targetOption(),
					{
						type: 'dropdown',
						label: 'Delay time (ms)',
						id: 'delay',
						default: 'own',
						allowCustom: true,
						choices: delayChoices(true),
						tooltip:
							"How long the machines below the top one wait, in milliseconds. Each machine's own delay (default) uses the " +
							'connection page. Pick one or type any number, 0 or more, no upper limit; text and negative numbers are ' +
							"logged and each machine's own delay is used. The top connected machine always fires straight away.",
					},
				],
				callback: async (action, context) => this.runAction(id, options, action, context),
			}
		}
		return { ...out, ...this.rebelActions() }
	}

	async runAction(id, options, action, context) {
		const plan = firingPlan(
			this.config,
			(s) => this.isConnected(s),
			action.options.target ?? 'legacy',
			action.options.delay ?? 'own',
			(level, msg) => this.log(level, `${id}: ${msg}`),
		)
		const run = async (slot) => {
			if (!this.machines.has(slot)) return
			const def = this.compiledFor(slot).actions[id]
			if (!def) return
			const event = { ...action, actionId: id, options: textOptions(options, action.options) }
			try {
				await def.callback(event, legacyContext(context))
			} catch (e) {
				this.log('error', `${machineLabel(this.config, slot)}: ${def.name} failed: ${e?.message ?? e}`)
			}
		}
		const now = []
		for (const { slot, ms } of plan) {
			if (ms === 0) now.push(run(slot))
			else setTimeout(() => void run(slot), ms)
		}
		await Promise.all(now)
	}

	feedbackDefinitions() {
		const base = this.compiledFor(this.listSlot()).feedbacks
		const out = {}
		for (const [id, def] of Object.entries(base)) {
			const options = addTooltips(convertOptions(def.options ?? []), 'feedback', id, def.name)
			const feedback = {
				type: def.type,
				name: def.name,
				description: def.description,
				options: [
					...options,
					this.targetOption(
						'Which machine this shows: the top connected machine of a group, or one machine. Default: the default group.',
					),
				],
				callback: async (fb, context) => {
					const slot = followSlot(this.config, (s) => this.isConnected(s), fb.options.target ?? 'legacy')
					const own = slot && this.machines.has(slot) ? this.compiledFor(slot).feedbacks[id] : undefined
					if (!own) return def.type === 'boolean' ? false : {}
					return own.callback({ ...fb, options: textOptions(options, fb.options) }, legacyContext(context))
				},
			}
			if (def.type === 'boolean') feedback.defaultStyle = def.defaultStyle
			if (def.type === 'advanced') feedback.affectedProperties = ['bgcolor']
			if (def.showInvert !== undefined) feedback.showInvert = def.showInvert
			out[id] = feedback
		}
		return { ...out, ...this.rebelFeedbacks() }
	}

	defineVariables() {
		clearTimeout(this.varDefTimer)
		const defs = {}
		const followedDefs = this.machineDefs.get(this.followed) ?? compileVariableDefinition()
		for (const d of followedDefs) defs[d.variableId] = { name: d.name }
		defs.follow = { name: 'Fixed name of the machine the main variables follow (top connected of the default group)' }
		defs.follow_name = { name: 'Name of the machine the main variables follow' }
		defs.copy_prompt = { name: 'Cue copying: the confirm prompt, progress, or the last result' }
		defs.all_top = { name: 'Group All: fixed name of its top connected machine' }
		defs.all_top_name = { name: 'Group All: name of its top connected machine' }
		for (let g = 1; g <= groupCount(this.config); g++) {
			defs[`g${g}_top`] = { name: `Group ${groupName(this.config, g)}: fixed name of its top connected machine` }
			defs[`g${g}_top_name`] = { name: `Group ${groupName(this.config, g)}: name of its top connected machine` }
		}
		for (const slot of this.machineSlots()) {
			const p = fixedName(slot).toLowerCase()
			const label = machineLabel(this.config, slot)
			defs[`${p}_status`] = { name: `${label}: status (Not set up / Offline / Connected / Top of ...)` }
			defs[`${p}_name`] = { name: `${label}: name` }
			defs[`${p}_host`] = { name: `${label}: host` }
			for (const d of this.machineDefs.get(slot) ?? compileVariableDefinition()) {
				defs[`${p}_${d.variableId}`] = { name: `${label}: ${d.name}` }
			}
		}
		this.setVariableDefinitions(defs)
	}

	definePresets(actions, feedbacks) {
		const m = this.machines.get(this.listSlot())
		const legacy = compilePresetDefinitions({ qVer: m?.qVer ?? 5, label: this.label })
		const { structure, presets } = convertPresets(legacy, actions, feedbacks)
		const own = rebelPresets(this)
		const ownLegacy = {}
		for (const [section, ids] of Object.entries(own.sections)) {
			for (const id of ids) ownLegacy[id] = { ...own.presets[id], type: 'button', category: section }
		}
		const ownConverted = convertPresets(ownLegacy, actions, feedbacks)
		Object.assign(presets, ownConverted.presets)
		for (const s of ownConverted.structure) {
			const existing = structure.find((x) => x.id === s.id)
			if (existing) existing.definitions.push(...s.definitions)
			else structure.push(s)
		}
		this.setPresetDefinitions(structure, presets)
	}

	// ---- the Rebel's own actions and feedbacks ----

	machineChoices() {
		return this.machineSlots().map((slot) => ({ id: `m${slot}`, label: machineLabel(this.config, slot) }))
	}

	rebelActions() {
		const machineChoices = this.machineChoices()
		const which = [{ id: 'connection', label: 'The whole connection' }, ...machineChoices]
		const fields = settableFields(this.config)
		return {
			copy_cues: {
				name: 'Copy cues between machines',
				description:
					"Copies cues from one QLab machine to another (QLab 5, TCP; the target's passcode needs Edit access). Press once to " +
					'ask, press again within the confirm time to copy.',
				options: [
					{
						type: 'dropdown',
						label: 'From',
						id: 'from',
						default: 'm1',
						choices: machineChoices,
						tooltip: 'The machine to copy from. Default: F53QL1.',
					},
					{
						type: 'dropdown',
						label: 'To',
						id: 'to',
						default: machineChoices[1]?.id ?? 'm1',
						choices: machineChoices,
						tooltip: 'The machine to copy to. Default: F53QL2.',
					},
					{
						type: 'dropdown',
						label: 'Mode',
						id: 'mode',
						default: 'update',
						choices: [
							{ id: 'update', label: 'Update differences' },
							{ id: 'rebuild', label: 'Rebuild' },
						],
						tooltip:
							'Update differences (default): changes only what differs and adds missing cues; cues only on the target stay. ' +
							"Rebuild: deletes the target's cues in scope and creates them again from the source.",
					},
					{
						type: 'dropdown',
						label: 'Scope',
						id: 'scope',
						default: 'workspace',
						disableAutoExpression: true,
						choices: [
							{ id: 'workspace', label: 'Whole workspace' },
							{ id: 'cuelist', label: 'One cue list' },
							{ id: 'selected', label: 'Selected cue(s)' },
						],
						tooltip:
							'Whole workspace (default): every cue list. One cue list: the one given below. Selected cue(s): the cues selected ' +
							'on the source machine, with everything inside them.',
					},
					{
						type: 'textinput',
						label: 'Cue list ID',
						id: 'cuelist',
						default: '',
						useVariables: true,
						isVisibleExpression: "$(options:scope) == 'cuelist'",
						tooltip:
							"The source cue list's unique ID. Blank (default): the source machine's Cue List setting, else its first cue list.",
					},
					{
						type: 'dropdown',
						label: 'Cues running on the target',
						id: 'running',
						default: 'default',
						choices: [
							{ id: 'default', label: 'As the connection page says' },
							{ id: 'skip', label: 'Skip running cues' },
							{ id: 'refuse', label: "Refuse: don't copy while anything is running" },
							{ id: 'copy', label: 'Copy anyway' },
						],
						tooltip: 'What to do with cues running on the target. As the connection page says (default: skip running cues).',
					},
				],
				callback: async (action) => this.copyPress(action),
			},
			set_connection_settings: {
				name: 'Set connection settings',
				description:
					"Changes this connection's settings. Pick the machine (or the whole connection), fill in only what you want to change; " +
					'blank = leave as is. Anything set here shows on the connection page with a Change back tick. Put it in a trigger on ' +
					'"variable changed" to drive the connection from a variable.',
				options: [
					{
						type: 'dropdown',
						label: 'Settings of',
						id: 'which',
						default: 'connection',
						disableAutoExpression: true,
						choices: which,
						tooltip: 'The whole connection (default), or one machine.',
					},
					...fields.map((f) => ({
						type: 'textinput',
						id: f.id,
						label: f.label,
						default: '',
						useVariables: true,
						isVisibleExpression: f.slot === undefined ? "$(options:which) == 'connection'" : `$(options:which) == 'm${f.slot}'`,
						tooltip: `${f.hint} Blank = leave as is. Values that don't fit are skipped and logged.`,
					})),
				],
				callback: async (action) => {
					const values = {}
					for (const f of settableFields(this.config)) values[f.id] = action.options[f.id] ?? ''
					const next = applyActionSettings(this.config, values, (msg) => this.log('warn', msg))
					if (next === null) return
					validateConfig(next)
					this.saveConfig(next)
					this.useConfig(next)
				},
			},
		}
	}

	rebelFeedbacks() {
		return {
			machine_status: {
				type: 'boolean',
				name: 'Machine status',
				description: 'On when a QLab machine is connected, offline, or the top connected machine of a group.',
				options: [
					{
						type: 'dropdown',
						label: 'Machine',
						id: 'machine',
						default: 'm1',
						choices: this.machineChoices(),
						tooltip: 'Which machine. Default: F53QL1.',
					},
					{
						type: 'dropdown',
						label: 'Is',
						id: 'state',
						default: 'connected',
						disableAutoExpression: true,
						choices: [
							{ id: 'connected', label: 'Connected' },
							{ id: 'offline', label: 'Offline (or not set up)' },
							{ id: 'top', label: 'Top of a group' },
						],
						tooltip:
							'Connected (default): talking to QLab. Offline: set up but not connected, or not set up. Top of a group: the ' +
							'top connected machine of the group below.',
					},
					{
						type: 'dropdown',
						label: 'Group',
						id: 'group',
						default: 'default',
						isVisibleExpression: "$(options:state) == 'top'",
						choices: [
							{ id: 'default', label: 'Default group' },
							{ id: 'all', label: 'All' },
							...range(groupCount(this.config)).map((g) => ({ id: `g${g}`, label: groupName(this.config, g) })),
						],
						tooltip: 'For "Top of a group": which group. Default: the default group.',
					},
				],
				defaultStyle: { bgcolor: combineRgb(0, 102, 0), color: combineRgb(255, 255, 255) },
				callback: (fb) => {
					const slot = Number(String(fb.options.machine ?? '').replace(/^m/, ''))
					switch (fb.options.state) {
						case 'offline':
							return !this.isConnected(slot)
						case 'top':
							return (
								this.isConnected(slot) &&
								followSlot(this.config, (s) => this.isConnected(s), fb.options.group ?? 'default') === slot
							)
						default:
							return this.isConnected(slot)
					}
				},
			},
			copy_confirm: {
				type: 'boolean',
				name: 'Copy waiting for the second press',
				description: 'On while a "Copy cues between machines" action on this button is waiting to be pressed again.',
				options: [],
				defaultStyle: { bgcolor: combineRgb(204, 102, 0), color: combineRgb(255, 255, 255) },
				callback: (fb) => this.copyPending.has(fb.controlId),
			},
			copy_busy: {
				type: 'boolean',
				name: 'Copy in progress',
				description: 'On while cues are being copied between machines.',
				options: [],
				defaultStyle: { bgcolor: combineRgb(0, 0, 153), color: combineRgb(255, 255, 255) },
				callback: () => this.copyBusy,
			},
		}
	}

	// ---- cue copying ----

	copyPress(action) {
		const key = action.controlId ?? 'action'
		const from = Number(String(action.options.from).replace(/^m/, ''))
		const to = Number(String(action.options.to).replace(/^m/, ''))
		const running =
			action.options.running === 'default' || !action.options.running ? this.config.copy_running : action.options.running
		const prompt =
			running === 'skip'
				? 'Copy, skipping running cues?'
				: running === 'refuse'
					? 'Copy? (refused if anything is running)'
					: 'Copy, including running cues?'
		const pending = this.copyPending.get(key)
		if (!pending) {
			if (this.copyBusy) {
				this.log('info', 'Copy cues: a copy is already running')
				return
			}
			const seconds = Number(this.config.copy_confirm) || 5
			const timer = setTimeout(() => {
				this.copyPending.delete(key)
				this.setCopyPrompt('')
				this.queueChecks(['copy_confirm'])
			}, seconds * 1000)
			this.copyPending.set(key, { timer })
			this.setCopyPrompt(prompt)
			this.queueChecks(['copy_confirm'])
			return
		}
		clearTimeout(pending.timer)
		this.copyPending.delete(key)
		this.queueChecks(['copy_confirm'])
		return this.runCopy(from, to, action.options, running)
	}

	setCopyPrompt(text) {
		this.pendingVars.copy_prompt = text
		this.flushVarsSoon()
	}

	async runCopy(from, to, options, running) {
		const src = this.machines.get(from)
		const dst = this.machines.get(to)
		if (!src || !dst) {
			this.setCopyPrompt('Copy: machine not on this connection')
			return
		}
		this.copyBusy = true
		this.queueChecks(['copy_busy'])
		const label = `${machineLabel(this.config, from)} to ${machineLabel(this.config, to)}`
		try {
			const result = await copyCues(src, dst, {
				mode: options.mode === 'rebuild' ? 'rebuild' : 'update',
				scope: ['workspace', 'cuelist', 'selected'].includes(options.scope) ? options.scope : 'workspace',
				cueList: String(options.cuelist ?? '').trim(),
				running,
				log: (level, msg) => this.log(level, msg),
				progress: (text) => this.setCopyPrompt(text),
			})
			const summary =
				`Copied: ${result.created} new, ${result.changed} changed, ${result.deleted} deleted, ${result.skipped} skipped` +
				(result.problems.length ? `, ${result.problems.length} problem(s), see the log` : '')
			this.log('info', `Copy ${label}: ${summary}`)
			this.setCopyPrompt(summary)
		} catch (e) {
			this.log('warn', `Copy ${label}: ${e?.message ?? e}`)
			this.setCopyPrompt(`Copy failed: ${e?.message ?? e}`)
		} finally {
			this.copyBusy = false
			this.queueChecks(['copy_busy'])
		}
	}
}
