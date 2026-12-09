// Companion 5 rules and the Rebel tooltip rule, checked on every definition
import { test } from 'node:test'
import assert from 'node:assert/strict'
import Rebel from '../qlabfb.js'

async function rebel(config = {}) {
	const r = new Rebel({ label: 'qlab' })
	await r.init(config)
	return r
}

test('every action and feedback option has a tooltip; dropdown defaults are real choices', async () => {
	const r = await rebel()
	for (const [kind, defs] of [
		['action', r.actions],
		['feedback', r.feedbacks],
	]) {
		for (const [id, d] of Object.entries(defs)) {
			for (const o of d.options) {
				if (o.type === 'static-text') continue
				assert.ok(o.tooltip && o.tooltip.length > 10, `${kind} ${id} option ${o.id} has a tooltip`)
				if (o.type === 'dropdown' && !o.allowCustom) {
					assert.ok(o.choices.some((c) => c.id === o.default), `${kind} ${id} ${o.id}: default ${o.default} is a choice`)
				}
				assert.equal(typeof o.isVisible, 'undefined', `${kind} ${id} ${o.id}: no isVisible function in base 2.x`)
			}
		}
	}
	await r.destroy()
})

test('fields read by isVisibleExpression cannot be expressions', async () => {
	const r = await rebel()
	for (const defs of [r.actions, r.feedbacks]) {
		for (const [id, d] of Object.entries(defs)) {
			for (const o of d.options) {
				if (!o.isVisibleExpression) continue
				for (const m of o.isVisibleExpression.matchAll(/\$\(options:(\w+)\)/g)) {
					const read = d.options.find((x) => x.id === m[1])
					assert.ok(read, `${id}: ${o.id} reads ${m[1]}, which exists`)
					assert.equal(read.disableAutoExpression, true, `${id}: ${m[1]} has disableAutoExpression`)
				}
			}
		}
	}
	await r.destroy()
})

test('every preset carries every option, with a value of the right kind', async () => {
	const r = await rebel()
	const { structure, presets } = r.presets
	const listed = new Set(structure.flatMap((s) => s.definitions))
	for (const id of Object.keys(presets)) assert.ok(listed.has(id), `preset ${id} is in a section`)
	for (const [pid, p] of Object.entries(presets)) {
		assert.equal(p.type, 'simple')
		for (const step of p.steps) {
			for (const a of [...step.down, ...step.up]) {
				const def = r.actions[a.actionId]
				assert.ok(def, `${pid}: action ${a.actionId} exists`)
				for (const o of def.options) {
					if (o.type === 'static-text') continue
					assert.ok(o.id in a.options, `${pid}: ${a.actionId} has ${o.id}`)
					assert.notEqual(a.options[o.id], undefined, `${pid}: ${a.actionId}.${o.id} is filled`)
					if (o.type === 'dropdown' && !o.allowCustom)
						assert.ok(o.choices.some((c) => c.id === a.options[o.id]), `${pid}: ${a.actionId}.${o.id}=${a.options[o.id]} is a choice`)
				}
			}
		}
		for (const f of p.feedbacks) {
			const def = r.feedbacks[f.feedbackId]
			assert.ok(def, `${pid}: feedback ${f.feedbackId} exists`)
			for (const o of def.options) {
				if (o.type === 'static-text') continue
				assert.ok(o.id in f.options, `${pid}: ${f.feedbackId} has ${o.id}`)
				if (o.type === 'dropdown' && !o.allowCustom)
					assert.ok(o.choices.some((c) => c.id === f.options[o.id]), `${pid}: ${f.feedbackId}.${o.id}=${f.options[o.id]} is a choice`)
			}
		}
	}
	await r.destroy()
})

test('the official presets all come through', async () => {
	const { compilePresetDefinitions } = await import('../presets.js')
	const legacy = compilePresetDefinitions({ qVer: 5, label: 'qlab' })
	const r = await rebel()
	for (const id of Object.keys(legacy)) assert.ok(r.presets.presets[id], `preset ${id}`)
	assert.ok(r.presets.presets['patch-audio-selected'])
	assert.ok(r.presets.presets['patch-video-selected'])
	assert.equal(r.presets.presets['patch-audio-selected'].name, 'Selected cue audio patch')
	assert.equal(r.presets.presets['patch-video-selected'].name, 'Selected cue video patch')
	await r.destroy()
})

test('every connection field has a tooltip or is information', async () => {
	const r = await rebel({ machine_count: 9, group_count: 2 })
	for (const f of r.getConfigFields()) {
		if (f.type === 'static-text') continue
		if (f.id.endsWith('_set')) continue
		assert.ok(f.tooltip && f.tooltip.length > 10, `config field ${f.id} has a tooltip`)
	}
	const ids = r.getConfigFields().map((f) => f.id)
	assert.ok(ids.includes('m8_bonjour'))
	assert.ok(!ids.includes('m9_bonjour'), 'Bonjour list on the first 8 machines only')
	assert.ok(ids.includes('m9_host'))
	assert.equal(new Set(ids).size, ids.length, 'config ids are unique')
	await r.destroy()
})

test('variables are defined as an object (base 2.x)', async () => {
	const r = await rebel()
	assert.ok(!Array.isArray(r.varDefs))
	assert.ok(r.varDefs.f53ql1_r_name)
	assert.ok(r.varDefs.f53ql3_status)
	assert.ok(r.varDefs.s_patch && r.varDefs.s_vpatch)
	assert.ok(r.varDefs.copy_prompt)
	await r.destroy()
})
