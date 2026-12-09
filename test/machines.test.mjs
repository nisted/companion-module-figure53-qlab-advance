import { test } from 'node:test'
import assert from 'node:assert/strict'
import Rebel from '../qlabfb.js'
import { FakeQLab, cue } from './fake-qlab.mjs'

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
async function until(fn, ms = 3000) {
	const end = Date.now() + ms
	while (Date.now() < end) {
		if (fn()) return true
		await wait(20)
	}
	return false
}

async function twoMachines(extra = {}) {
	const q1 = new FakeQLab()
	const q2 = new FakeQLab({ workspace: 'WS-2' })
	q1.lists[0].cues.push(cue('Audio', '1', 'Intro', { audioOutputPatchName: 'Patch 1', audioOutputPatchID: 'AP-1' }))
	await q1.listen()
	await q2.listen()
	const r = new Rebel({ label: 'qlab' })
	await r.init({
		m1_host: '127.0.0.1',
		m1_port: String(q1.port),
		m2_host: '127.0.0.1',
		m2_port: String(q2.port),
		m2_delay: '150',
		...extra,
	})
	assert.ok(await until(() => r.isConnected(1) && r.isConnected(2)), 'both machines connect')
	// the official code asks for the cue lists on its second pass, 5 s after connecting
	assert.ok(await until(() => r.vars.f53ql1_q_ver && r.machines.get(1).cueOrder.length > 0 && r.machines.get(2).cueOrder.length >= 0 && r.machines.get(2).pulse, 9000), 'cue lists read')
	await wait(100)
	return { q1, q2, r }
}

async function done({ q1, q2, r }) {
	await r.destroy()
	await q1.close().catch(() => {})
	await q2.close().catch(() => {})
}

test('two machines connect; status, names and per-machine variables', async () => {
	const t = await twoMachines()
	try {
		const { r } = t
		assert.equal(r.status.s, 'ok')
		assert.match(r.status.m, /All 2 machines connected/)
		assert.equal(r.vars.f53ql1_name, 'Main')
		assert.equal(r.vars.f53ql2_name, 'Backup')
		assert.equal(r.vars.f53ql1_status, 'Top of All, Show')
		assert.equal(r.vars.f53ql2_status, 'Connected')
		assert.equal(r.vars.follow, 'F53QL1')
		assert.equal(r.vars.f53ql1_q_ver, '5.4.1')
		assert.equal(r.vars.q_ver, '5.4.1', 'main variables follow machine 1')
		assert.equal(r.vars.f53ql1_q_1_name, 'Intro', 'per-cue variable with the machine prefix')
		assert.equal(r.vars.q_1_name, 'Intro')
		assert.equal(r.vars.f53ql3_status, 'Not set up')

	} finally {
		await done(t)
	}
})

test('GO to the default group: top fires at once, the next after its delay', async () => {
	const t = await twoMachines()
	try {
		const { q1, q2, r } = t
		const press = Date.now()
		await r.actions.go.callback({ actionId: 'go', controlId: 'b1', options: { target: 'default', delay: 'own' } }, {})
		assert.ok(await until(() => q1.commands().some((c) => c.endsWith('/go'))))
		const t1 = q1.received.find((x) => x.address.endsWith('/go')).at
		assert.ok(await until(() => q2.commands().some((c) => c.endsWith('/go'))))
		const t2 = q2.received.find((x) => x.address.endsWith('/go')).at
		assert.ok(t1 - press < 100, `top machine at once (${t1 - press} ms)`)
		assert.ok(t2 - press >= 140, `second machine after its 150 ms delay (${t2 - press} ms)`)

	} finally {
		await done(t)
	}
})

test('per-action delay override; bad delay is logged and the own delay used', async () => {
	const t = await twoMachines()
	try {
		const { q2, r } = t
		const press = Date.now()
		await r.actions.go.callback({ actionId: 'go', options: { target: 'all', delay: '400' } }, {})
		assert.ok(await until(() => q2.commands().some((c) => c.endsWith('/go'))))
		assert.ok(q2.received.find((x) => x.address.endsWith('/go')).at - press >= 380)
		await r.actions.stop.callback({ actionId: 'stop', options: { target: 'all', delay: '-5' } }, {})
		assert.ok(r.logs.some(([, m]) => /below 0/.test(m)))

	} finally {
		await done(t)
	}
})

test('step-up: top offline, the next fires straight away and main variables follow it', async () => {
	const t = await twoMachines()
	try {
		const { q1, q2, r } = t
		await q1.close()
		assert.ok(await until(() => !r.isConnected(1)))
		await wait(60)
		assert.equal(r.vars.follow, 'F53QL2')
		assert.equal(r.vars.f53ql1_status, 'Offline')
		assert.equal(r.vars.f53ql2_status, 'Top of All, Show')
		assert.equal(r.status.s, 'unknown_warning')
		assert.equal(r.vars.q_1_name, undefined, "machine 1's cue variables gone from the main set")
		const press = Date.now()
		await r.actions.go.callback({ actionId: 'go', options: { target: 'g1', delay: 'own' } }, {})
		assert.ok(await until(() => q2.commands().some((c) => c.endsWith('/go'))))
		assert.ok(q2.received.find((x) => x.address.endsWith('/go')).at - press < 100, 'no delay when stepping up')

	} finally {
		await done(t)
	}
})

test('buttons from the official module (no Target) go to machine 1 only', async () => {
	const t = await twoMachines()
	try {
		const { q1, q2, r } = t
		await r.actions.go.callback({ actionId: 'go', options: {} }, {})
		assert.ok(await until(() => q1.commands().some((c) => c.endsWith('/go'))))
		await wait(250)
		assert.ok(!q2.commands().some((c) => c.endsWith('/go')))

	} finally {
		await done(t)
	}
})

test('a single machine target; targets typed as names', async () => {
	const t = await twoMachines()
	try {
		const { q1, q2, r } = t
		await r.actions.go.callback({ actionId: 'go', options: { target: 'Backup', delay: 'own' } }, {})
		assert.ok(await until(() => q2.commands().some((c) => c.endsWith('/go'))))
		await r.actions.stop.callback({ actionId: 'stop', options: { target: 'F53QL1', delay: 'own' } }, {})
		assert.ok(await until(() => q1.commands().some((c) => c.endsWith('/stop'))))
		await r.actions.stop.callback({ actionId: 'stop', options: { target: 'Nowhere', delay: 'own' } }, {})
		assert.ok(r.logs.some(([, m]) => /Nowhere/.test(m)))

	} finally {
		await done(t)
	}
})

test('feedbacks follow the target; patch feedback and variables', async () => {
	const t = await twoMachines()
	try {
		const { q1, r } = t
		const id = q1.lists[0].cues[0].uniqueID
		q1.selected = [id]
		r.machines.get(1).sendOSC('/selectedCues', [], true)
		assert.ok(await until(() => r.vars.f53ql1_s_patch === 'Patch 1'))
		assert.equal(r.vars.s_patch, 'Patch 1')
		const fb = r.feedbacks.cue_audio_patch
		const opts = { scope: 'S', q_num: '', q_id: '', patch: 'AP-1', match: 'default', target: 'default' }
		assert.equal(await fb.callback({ options: opts, controlId: 'x' }, {}), true)
		assert.equal(await fb.callback({ options: { ...opts, patch: 'AP-2' }, controlId: 'x' }, {}), false)
		assert.equal(await fb.callback({ options: { ...opts, patch: 'Patch 1', match: 'name' }, controlId: 'x' }, {}), true)
		assert.equal(await fb.callback({ options: { ...opts, target: 'm2' }, controlId: 'x' }, {}), false, 'machine 2 has no such cue')
		assert.ok(await until(() => r.feedbacks.cue_audio_patch.options.find((o) => o.id === 'patch').choices.length === 2))
		const patchChoices = r.feedbacks.cue_audio_patch.options.find((o) => o.id === 'patch').choices
		assert.deepEqual(patchChoices.map((c) => c.label), ['Patch 1', 'Patch 2'])

	} finally {
		await done(t)
	}
})

test('copy cues: two presses, then the target has the cues', async () => {
	const t = await twoMachines()
	try {
		const { q1, q2, r } = t
		q1.lists[0].cues.push(cue('Group', '2', 'Scene', { mode: 6, cues: [cue('Text', '2.1', 'Title', { text: 'Hello' })] }))
		const action = { actionId: 'copy_cues', controlId: 'btn', options: { from: 'm1', to: 'm2', mode: 'update', scope: 'workspace', cuelist: '', running: 'default' } }
		await r.actions.copy_cues.callback(action, {})
		await wait(40)
		assert.equal(r.vars.copy_prompt, 'Copy, skipping running cues?')
		assert.equal(await r.feedbacks.copy_confirm.callback({ controlId: 'btn', options: {} }), true)
		assert.equal(q2.all().size, 1, 'nothing copied after one press')
		await r.actions.copy_cues.callback(action, {})
		assert.ok(await until(() => /^Copied/.test(r.vars.copy_prompt ?? ''), 5000), `copy finished: ${r.vars.copy_prompt}`)
		const copied = [...q2.all().values()]
		const names = copied.map((c) => c.name).sort()
		assert.deepEqual(names, ['Intro', 'Main Cue List', 'Scene', 'Title'])
		const title = copied.find((c) => c.name === 'Title')
		assert.equal(title.text, 'Hello')
		assert.equal(title.number, '2.1')
		assert.equal(q2.all().get(title.parent)?.name, 'Scene', 'Title went inside its group')
		// a second copy changes nothing
		await r.actions.copy_cues.callback(action, {})
		await r.actions.copy_cues.callback(action, {})
		assert.ok(await until(() => /^Copied: 0 new, 0 changed/.test(r.vars.copy_prompt ?? ''), 5000), r.vars.copy_prompt)

	} finally {
		await done(t)
	}
})

test('copy prompt goes away after the confirm time', async () => {
	const t = await twoMachines({ copy_confirm: 1 })
	try {
		const { r } = t
		const action = { actionId: 'copy_cues', controlId: 'b2', options: { from: 'm1', to: 'm2', mode: 'update', scope: 'workspace', cuelist: '', running: 'refuse' } }
		await r.actions.copy_cues.callback(action, {})
		await wait(40)
		assert.match(r.vars.copy_prompt, /refused/)
		assert.ok(await until(() => r.vars.copy_prompt === '', 1500))
		assert.equal(await r.feedbacks.copy_confirm.callback({ controlId: 'b2', options: {} }), false)

	} finally {
		await done(t)
	}
})

test('per-cue times (#235, #211), second colour (#238) and the playlist cue (#183)', async () => {
	const q1 = new FakeQLab()
	const pl = cue('Group', '5', 'Playlist', { mode: 6, isRunning: true, duration: 100, actionElapsed: 0, percentActionElapsed: 0.1 })
	const song = cue('Audio', '5.1', 'Song', { duration: 60, actionElapsed: 20, preWait: 3, preWaitElapsed: 1, postWait: 2, postWaitElapsed: 0.5, isRunning: true, colorName: 'red', secondColorName: 'blue', useSecondColor: true })
	pl.cues.push(song)
	q1.lists[0].cues.push(pl)
	pl['playlist/currentCueID'] = song.uniqueID
	await q1.listen()
	const r = new Rebel({ label: 'qlab' })
	await r.init({ machine_count: 1, m1_host: '127.0.0.1', m1_port: String(q1.port) })
	try {
		assert.ok(await until(() => r.vars.q_5_1_name === 'Song' || r.vars['q_5.1_name'] === 'Song', 9000), 'cues read')
		const v = (k) => r.vars[`q_5.1_${k}`]
		assert.equal(v('total'), 60)
		assert.equal(v('remaining'), 40)
		assert.equal(v('prewait_elapsed'), 1)
		assert.equal(v('prewait_left'), 2)
		assert.equal(v('postwait_left'), 1.5)
		const m = r.machines.get(1)
		const q = m.wsCues[song.uniqueID]
		const blue = m.colorOf(q)
		assert.notEqual(blue, q.qColor, 'running cue shows its second colour')
		assert.equal(m.colorOf(q, 'off'), q.qColor)
		r.config.second_colour = false
		assert.equal(m.colorOf(q), q.qColor, 'connection page off: first colour')
		assert.ok(await until(() => r.vars.r_pl_current_name === 'Song', 4000), `playlist current: ${r.vars.r_pl_current_name}`)
	} finally {
		await r.destroy()
		await q1.close()
	}
})
