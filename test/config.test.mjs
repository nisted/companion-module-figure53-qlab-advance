import { test } from 'node:test'
import assert from 'node:assert/strict'
import { UpgradeScripts } from '../upgrades.js'
import {
	applyActionSettings,
	applyConnectionPage,
	groupMemberProblems,
	groupMembers,
	machineSettings,
	parseDelay,
	validateConfig,
} from '../rebel/config.js'
import { firingPlan, resolveTarget } from '../rebel/targets.js'
import { parseOscArguments } from '../actions.js'

test('the official module config becomes machine 1; old buttons get Target and Delay', () => {
	const config = { host: '10.0.0.5', port: 53000, passcode: '1234', workspace: 'W', cuelist: 'C', useTCP: true, useTenths: true, exposeVariables: false }
	const props = {
		config,
		secrets: null,
		actions: [{ id: 'a', controlId: 'c', actionId: 'go', options: {} }, { id: 'b', controlId: 'c', actionId: 'next', options: { seq: { value: true, isExpression: false } } }],
		feedbacks: [{ id: 'f', controlId: 'c', feedbackId: 'playhead_bg', options: {} }],
	}
	const result = UpgradeScripts[UpgradeScripts.length - 2]({ currentConfig: config }, props)
	assert.equal(result.updatedConfig.m1_host, '10.0.0.5')
	assert.equal(result.updatedConfig.m1_port, '53000')
	assert.equal(result.updatedConfig.m1_passcode, '1234')
	assert.equal(result.updatedConfig.use_tenths, true)
	assert.equal(result.updatedConfig.host, undefined)
	assert.equal(result.updatedConfig.legacy_target, 'm1')
	const go = result.updatedActions.find((a) => a.actionId === 'go')
	assert.deepEqual(go.options.target, { value: 'legacy', isExpression: false })
	assert.deepEqual(go.options.delay, { value: 'own', isExpression: false })
	const next = result.updatedActions.find((a) => a.actionId === 'next')
	assert.deepEqual(next.options.seq, { value: true, isExpression: false }, 'existing option untouched')
	assert.deepEqual(next.options.what, { value: 'playhead', isExpression: false })
	const fb = result.updatedFeedbacks[0]
	assert.deepEqual(fb.options.second, { value: 'default', isExpression: false })
	assert.deepEqual(fb.options.target, { value: 'legacy', isExpression: false })
	// a second run changes nothing
	const again = UpgradeScripts[UpgradeScripts.length - 1]({}, { ...props, config: result.updatedConfig })
	assert.equal(again.updatedConfig, null)
	assert.equal(again.updatedActions.length, 0)
})

test('groups: slot numbers in priority order, problems listed', () => {
	const c = validateConfig({ machine_count: 3, g1_members: '2, 1, 7, x, 2' })
	assert.deepEqual(groupMembers(c, 1), [2, 1])
	assert.deepEqual(groupMemberProblems(c, 1), ['7', 'x'])
})

test('delays: 0 or more, no upper limit, text and negatives rejected', () => {
	assert.deepEqual(parseDelay('0'), { ok: true, ms: 0 })
	assert.deepEqual(parseDelay('2000 (2 seconds)'), { ok: true, ms: 2000 })
	assert.deepEqual(parseDelay('3600000'), { ok: true, ms: 3600000 })
	assert.equal(parseDelay('-1').ok, false)
	assert.equal(parseDelay('soon').ok, false)
})

test('targets and the firing plan', () => {
	const c = validateConfig({ machine_count: 3, g1_members: '2, 1', m1_delay: '500', m2_delay: '1000', m3_delay: '3000' })
	assert.equal(resolveTarget(c, 'g1'), null, 'no groups')
	assert.equal(resolveTarget(c, 'Show'), null)
	assert.deepEqual(resolveTarget(c, 'default').slots, [1, 2, 3])
	assert.deepEqual(resolveTarget(c, 'legacy').slots, [1])
	assert.deepEqual(resolveTarget({ ...c, legacy_target: 'default', default_group: 'g1' }, 'legacy').slots, [1, 2, 3])
	assert.equal(resolveTarget(c, 'm9'), null)
	const log = () => {}
	assert.deepEqual(firingPlan(c, () => true, 'default', 'own', log), [
		{ slot: 1, ms: 0 },
		{ slot: 2, ms: 1000 },
		{ slot: 3, ms: 3000 },
	])
	assert.deepEqual(firingPlan(c, (s) => s !== 1, 'default', 'own', log), [{ slot: 2, ms: 0 }, { slot: 3, ms: 3000 }], 'step-up, no delay')
	assert.deepEqual(firingPlan(c, () => true, 'all', '250', log), [
		{ slot: 1, ms: 0 },
		{ slot: 2, ms: 250 },
		{ slot: 3, ms: 250 },
	])
	assert.deepEqual(firingPlan(c, () => false, 'all', 'own', log), [])
})

test('Duplicate machine X follows X, even through a chain', () => {
	const c = validateConfig({ machine_count: 3, m1_workspace: 'W1', m1_cuelist: 'C1', m2_dup: 'm1', m3_dup: 'm2', m3_workspace: 'W3' })
	assert.equal(machineSettings(c, 2).workspace, 'W1')
	assert.equal(machineSettings(c, 3).cuelist, 'C1')
	const loop = validateConfig({ machine_count: 2, m1_dup: 'm2', m2_dup: 'm1', m1_workspace: 'A', m2_workspace: 'B' })
	assert.ok(['A', 'B'].includes(machineSettings(loop, 1).workspace), 'a loop stops')
})

test('own TCP / Tenths / Expose, or the every-machine settings', () => {
	const c = validateConfig({ machine_count: 2, use_tenths: true, m2_own: true, m2_tenths: false })
	assert.equal(machineSettings(c, 1).useTenths, true)
	assert.equal(machineSettings(c, 2).useTenths, false)
})

test('Set connection settings, then Change back', () => {
	const c = validateConfig({ machine_count: 2, m2_host: '10.0.0.2', m2_delay: '0' })
	const warnings = []
	const next = applyActionSettings(c, { m2_host: '10.0.0.9', m2_delay: '-3', use_tcp: 'maybe' }, (w) => warnings.push(w))
	assert.equal(next.m2_host, '10.0.0.9')
	assert.equal(next.m2_host_set, true)
	assert.equal(next.m2_delay, '0')
	assert.equal(warnings.length, 2)
	// the page can't change a field the action has set...
	const page = { ...next, m2_host: '1.1.1.1' }
	applyConnectionPage(next, page)
	assert.equal(page.m2_host, '10.0.0.9')
	// ...until Change back is ticked
	const back = { ...page, m2_host_back: true }
	applyConnectionPage(page, back)
	assert.equal(back.m2_host, '10.0.0.2')
	assert.equal(back.m2_host_set, false)
	assert.equal(applyActionSettings(back, {}, () => {}), null, 'all blank: nothing changes')
})

test('custom OSC with several arguments (#201)', () => {
	assert.deepEqual(parseOscArguments('"RGBW1.intensity" 10'), [
		{ type: 's', value: 'RGBW1.intensity' },
		{ type: 'i', value: 10 },
	])
	assert.deepEqual(parseOscArguments('"two words" 1.5 -3 word'), [
		{ type: 's', value: 'two words' },
		{ type: 'f', value: 1.5 },
		{ type: 'i', value: -3 },
		{ type: 's', value: 'word' },
	])
	assert.deepEqual(parseOscArguments(''), [])
})

test('no groups: the page has none, and group or All targets upgrade to All machines', async () => {
	const { GetConfigFields } = await import('../rebel/config.js')
	const { targetChoices } = await import('../rebel/targets.js')
	const { upgradeNoGroups } = await import('../upgrades.js')
	const c = validateConfig({ machine_count: 2, group_count: 3 })
	assert.equal(c.group_count, 0)
	const ids = GetConfigFields(c, () => ({ workspaces: [], cueLists: [] })).map((f) => f.id)
	assert.ok(!ids.some((id) => /^g\d+_|group_count|default_group/.test(id)))
	assert.deepEqual(targetChoices(c).map((t) => t.id), ['default', 'm1', 'm2', 'legacy'])
	assert.equal(targetChoices(c)[0].label, 'All machines')
	const w = (v) => ({ value: v, isExpression: false })
	const res = upgradeNoGroups({}, {
		actions: [{ actionId: 'go', options: { target: w('g1') } }, { actionId: 'go', options: { target: w('all') } }, { actionId: 'go', options: { target: w('m2') } }],
		feedbacks: [{ feedbackId: 'playhead_bg', options: { target: w('g2') } }],
	})
	assert.deepEqual(res.updatedActions.map((a) => a.options.target.value), ['default', 'default'])
	assert.equal(res.updatedFeedbacks[0].options.target.value, 'default')
})
