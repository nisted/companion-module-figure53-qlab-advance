import { CreateConvertToBooleanFeedbackUpgradeScript } from '@companion-module/base'
import { compileActionDefinitions } from './actions.js'
import { compileFeedbackDefinitions } from './feedbacks.js'
import { QLabMachine } from './machine.js'
import { convertOptions, optionDefaults } from './rebel/options.js'

// Base 2.x hands upgrade scripts option values as { value, isExpression }; older configs may
// still have plain values. These read and write either.
const val = (o) => (o !== null && typeof o === 'object' && 'isExpression' in o ? o.value : o)
const wrap = (v) => ({ value: v, isExpression: false })

export const UpgradeScripts = [
	function (context, props) {
		const result = {
			updatedConfig: null,
			updatedActions: [],
			updatedFeedbacks: [],
		}

		for (let action of props.actions) {
			if (action.actionId == 'autoLoad') {
				if (val(action.options.autoId) == 1) {
					action.actionId = 'autoload'

					result.updatedActions.push(action)
				}
			}
			if ('flagged' == action.actionId && action.options.flaggId) {
				action.options.flagId = action.options.flaggId
				delete action.options.flaggId

				result.updatedActions.push(action)
			}
		}

		if (props.config) {
			if (props.config.useTenths == undefined) {
				props.config.useTenths = false

				result.updatedConfig = props.config
			}
		}

		return result
	},
	CreateConvertToBooleanFeedbackUpgradeScript({
		q_run: true,
		min_go: true,
		ws_mode: true,
		override: true,
	}),
	function (context, props) {
		// users from figure53-qlab (the other version)

		const result = {
			updatedConfig: null,
			updatedActions: [],
			updatedFeedbacks: [],
		}

		for (let action of props.actions) {
			if ('flagged' == action.actionId && action.options.flaggId) {
				action.options.flagId = action.options.flaggId
				delete action.options.flaggId

				result.updatedActions.push(action)
			}
		}

		return result
	},
	function (context, props) {
		// add default port # (QLab5 can configure a different port)

		const result = {
			updatedConfig: null,
			updatedActions: [],
			updatedFeedbacks: [],
		}

		if (props.config) {
			if (props.config.port == undefined) {
				props.config.port = '53000'
				result.updatedConfig = props.config
			}
			if (props.config.cuelist == undefined) {
				props.config.cuelist = 'default'
				result.updatedConfig = props.config
			}
		}

		return result
	},
	// QLab Rebel 3.0.0: several QLabs in one connection
	upgradeToRebel,
	upgradeNoGroups,
]

/** The official module's single QLab becomes machine 1 (F53QL1) */
export function moveConfigToMachine1(config) {
	if (!config || config.machine_count !== undefined) return false
	const move = (from, to) => {
		if (config[from] !== undefined) config[to] = config[from]
		delete config[from]
	}
	move('host', 'm1_host')
	move('port', 'm1_port')
	move('passcode', 'm1_passcode')
	move('workspace', 'm1_workspace')
	move('cuelist', 'm1_cuelist')
	move('bonjour_host', 'm1_bonjour')
	move('useTCP', 'use_tcp')
	move('useTenths', 'use_tenths')
	move('exposeVariables', 'expose_vars')
	if (config.m1_port !== undefined) config.m1_port = String(config.m1_port)
	config.machine_count = 3
	config.group_count = 1
	config.legacy_target = 'm1'
	config.default_group = 'all'
	return true
}

let defaultsCache = null
/** Every option's default for every action and feedback, plus Target and Delay */
export function rebelOptionDefaults() {
	if (defaultsCache) return defaultsCache
	const quiet = new Proxy({}, { get: () => () => undefined })
	const dummy = new QLabMachine(quiet, 1)
	const actions = {}
	for (const [id, def] of Object.entries(compileActionDefinitions(dummy))) {
		actions[id] = { ...optionDefaults(convertOptions(def.options ?? [])), target: 'legacy', delay: 'own' }
	}
	const feedbacks = {}
	for (const [id, def] of Object.entries(compileFeedbackDefinitions(dummy))) {
		feedbacks[id] = { ...optionDefaults(convertOptions(def.options ?? [])), target: 'legacy' }
	}
	defaultsCache = { actions, feedbacks }
	return defaultsCache
}

/**
 * QLab Rebel: move the config to machine 1, and give every existing action and feedback the
 * new options (Target "Old button: as the connection page says", Delay "each machine's own",
 * and the new options on Next/Previous, custom OSC and the colour feedbacks), so Companion 5
 * doesn't skip them for a blank option.
 */
export function upgradeToRebel(context, props) {
	const result = { updatedConfig: null, updatedActions: [], updatedFeedbacks: [] }
	if (props.config && moveConfigToMachine1(props.config)) result.updatedConfig = props.config
	const defaults = rebelOptionDefaults()
	for (const action of props.actions) {
		const d = defaults.actions[action.actionId]
		if (!d) continue
		let changed = false
		for (const [k, v] of Object.entries(d)) {
			if (action.options[k] === undefined) {
				action.options[k] = wrap(v)
				changed = true
			}
		}
		if (changed) result.updatedActions.push(action)
	}
	for (const fb of props.feedbacks) {
		const d = defaults.feedbacks[fb.feedbackId]
		if (!d) continue
		let changed = false
		for (const [k, v] of Object.entries(d)) {
			if (fb.options[k] === undefined) {
				fb.options[k] = wrap(v)
				changed = true
			}
		}
		if (changed) result.updatedFeedbacks.push(fb)
	}
	return result
}

/**
 * QLab Rebel 3.0.0-rebel.2: groups are gone (Nige, 17 Dec). A Target of a group, or the old "All" choice, becomes
 * "All machines" (id 'default'). Expressions are left as written (they resolve "All" and machine names).
 */
export function upgradeNoGroups(_context, props) {
	const result = { updatedConfig: null, updatedActions: [], updatedFeedbacks: [] }
	const fixTarget = (item) => {
		const t = item.options?.target
		if (!t || typeof t !== 'object' || t.isExpression) return false
		if (t.value === 'all' || /^g\d+$/.test(String(t.value))) {
			item.options.target = wrap('default')
			return true
		}
		return false
	}
	for (const action of props.actions ?? []) if (fixTarget(action)) result.updatedActions.push(action)
	for (const fb of props.feedbacks ?? []) if (fixTarget(fb)) result.updatedFeedbacks.push(fb)
	return result
}
