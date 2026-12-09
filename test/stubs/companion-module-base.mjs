// Test stand-in for @companion-module/base 2.x: only what the module uses, recording what it is given.
export const InstanceStatus = {
	Ok: 'ok', Connecting: 'connecting', Disconnected: 'disconnected', ConnectionFailure: 'connection_failure',
	BadConfig: 'bad_config', UnknownError: 'unknown_error', UnknownWarning: 'unknown_warning',
	AuthenticationFailure: 'authentication_failure', InsufficientPermissions: 'insufficient_permissions',
}
export const Regex = {
	IP: '/^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/',
	PORT: '/^([1-9]|[1-8][0-9]|9[0-9]|[1-8][0-9]{2}|9[0-8][0-9]|99[0-9]|[1-8][0-9]{3}|9[0-8][0-9]{2}|99[0-8][0-9]|999[0-9]|[1-5][0-9]{4}|6[0-4][0-9]{3}|65[0-4][0-9]{2}|655[0-2][0-9]|6553[0-4])$/',
	NUMBER: '/^\\d+$/', SIGNED_NUMBER: '/^[+-]?\\d+$/', FLOAT: '/^([0-9]*\\.)?[0-9]+$/',
	SIGNED_FLOAT: '/^[+-]?([0-9]*\\.)?[0-9]+$/', FLOAT_OR_INT: '/^([0-9]+)(\\.[0-9]+)?$/', SOMETHING: '/^.+$/',
	TIMECODE: '/^x$/',
}
export function combineRgb(r, g, b) { return ((r & 0xff) << 16) | ((g & 0xff) << 8) | (b & 0xff) }
export const EmptyUpgradeScript = () => ({ updatedConfig: null, updatedSecrets: null, updatedActions: [], updatedFeedbacks: [] })
export function CreateConvertToBooleanFeedbackUpgradeScript() { return EmptyUpgradeScript }
export class InstanceBase {
	constructor(internal) {
		this._t = internal ?? {}
		this.instanceOptions = { disableVariableValidation: false, disableNewConfigLayout: false }
		this.vars = {}; this.varDefs = {}; this.actions = {}; this.feedbacks = {}; this.presets = null
		this.status = null; this.logs = []; this.checked = []; this.savedConfig = null; this.sentOsc = []
	}
	get label() { return this._t.label ?? 'qlab' }
	get id() { return 'test' }
	saveConfig(c) { this.savedConfig = c }
	setActionDefinitions(a) { this.actions = a }
	setFeedbackDefinitions(f) { this.feedbacks = f }
	setPresetDefinitions(structure, presets) {
		if (presets === undefined) throw new Error('setPresetDefinitions needs (structure, presets) in base 2.x')
		this.presets = { structure, presets }
	}
	setVariableDefinitions(d) { if (Array.isArray(d)) throw new Error('Variable definitions should be an object, not an array'); this.varDefs = d }
	setVariableValues(v) { for (const [k, x] of Object.entries(v)) { if (x === undefined) delete this.vars[k]; else this.vars[k] = x } }
	getVariableValue(id) { return this.vars[id] }
	checkAllFeedbacks() { this.checked.push('*') }
	checkFeedbacks(...ids) { this.checked.push(...ids) }
	checkFeedbacksById(...ids) { this.checked.push(...ids) }
	recordAction() {}
	oscSend(host, port, path, args) { this.sentOsc.push({ host, port, path, args }) }
	updateStatus(s, m) { this.status = { s, m: m ?? null } }
	log(level, message) { this.logs.push([level, message]); if (process.env.SHOWLOG) console.log(level, message) }
}
