// QLab Rebel: copying cues from one QLab machine to another, over OSC (QLab 5).
// Reads the cues from the source machine and writes them to the target: Update differences
// (default: only what differs) or Rebuild (delete the target's cues in scope, then create them again).
//
// Untested against a real QLab when written (9 Dec 2026): the OSC addresses and keys come from the
// QLab 5 OSC dictionary. Things that can't be copied are logged.

/** Keys every cue has that can be written */
const GeneralKeys = [
	['name', 's'],
	['number', 's'],
	['notes', 's'],
	['colorName', 's'],
	['secondColorName', 's'],
	['useSecondColor', 'b'],
	['flagged', 'b'],
	['armed', 'b'],
	['autoLoad', 'b'],
	['continueMode', 'i'],
	['preWait', 'f'],
	['postWait', 'f'],
]

/** Keys by cue type (QLab 5 OSC dictionary) that can be read and written */
const TypeKeys = {
	audio: [
		['fileTarget', 's'],
		['startTime', 'f'],
		['endTime', 'f'],
		['playCount', 'i'],
		['infiniteLoop', 'b'],
		['rate', 'f'],
		['preservePitch', 'b'],
		['audioOutputPatchID', 's'],
		['doFade', 'b'],
	],
	mic: [
		['audioInputPatchID', 's'],
		['audioOutputPatchID', 's'],
		['duration', 'f'],
	],
	video: [
		['fileTarget', 's'],
		['startTime', 'f'],
		['endTime', 'f'],
		['playCount', 'i'],
		['infiniteLoop', 'b'],
		['rate', 'f'],
		['layer', 'i'],
		['opacity', 'f'],
		['blendMode', 'i'],
		['fillStage', 'b'],
		['fillStyle', 'i'],
		['holdLastFrame', 'b'],
		['preserveAspectRatio', 'b'],
		['stageID', 's'],
		['audioOutputPatchID', 's'],
	],
	camera: [
		['videoInputPatchID', 's'],
		['layer', 'i'],
		['opacity', 'f'],
		['blendMode', 'i'],
		['fillStage', 'b'],
		['fillStyle', 'i'],
		['stageID', 's'],
		['duration', 'f'],
	],
	text: [
		['text', 's'],
		['fixedWidth', 'f'],
		['layer', 'i'],
		['opacity', 'f'],
		['stageID', 's'],
		['duration', 'f'],
	],
	light: [
		['lightCommandText', 's'],
		['alwaysCollate', 'b'],
		['duration', 'f'],
	],
	fade: [
		['cueTargetID', 'id'],
		['duration', 'f'],
		['fadeType', 'i'],
		['levelsMode', 'i'],
		['geoMode', 'i'],
		['targetMode', 'i'],
		['stopTargetWhenDone', 'b'],
		['doLevel', 'b'],
		['doOpacity', 'b'],
		['doRate', 'b'],
		['doRotation', 'b'],
		['doScale', 'b'],
		['doTranslation', 'b'],
	],
	network: [
		['networkPatchID', 's'],
		['customString', 's'],
		['fps', 'i'],
		['duration', 'f'],
	],
	midi: [
		['midiPatchID', 's'],
		['messageType', 'i'],
		['channel', 'i'],
		['status', 'i'],
		['byte1', 'i'],
		['byte2', 'i'],
		['endValue', 'i'],
		['rawString', 's'],
		['doFade', 'b'],
		['command', 'i'],
		['commandFormat', 'i'],
		['deviceID', 'i'],
		['qNumber', 's'],
		['qList', 's'],
		['qPath', 's'],
		['macro', 'i'],
		['controlNumber', 'i'],
		['controlValue', 'i'],
		['timecodeString', 's'],
		['duration', 'f'],
	],
	'midi file': [
		['fileTarget', 's'],
		['midiPatchID', 's'],
		['rate', 'f'],
	],
	timecode: [
		['outputType', 'i'],
		['midiPatchID', 's'],
		['audioOutputPatchID', 's'],
		['framerate', 'i'],
		['ltcChannel', 'i'],
		['startTime', 'f'],
		['endTime', 'f'],
	],
	group: [['mode', 'i']],
	start: [['cueTargetID', 'id']],
	stop: [['cueTargetID', 'id']],
	pause: [['cueTargetID', 'id']],
	load: [
		['cueTargetID', 'id'],
		['loadActionAt', 'f'],
	],
	reset: [
		['cueTargetID', 'id'],
		['targetMode', 'i'],
	],
	devamp: [
		['cueTargetID', 'id'],
		['devampType', 'i'],
		['startNextCueWhenSliceEnds', 'b'],
		['stopTargetWhenSliceEnds', 'b'],
	],
	goto: [['cueTargetID', 'id']],
	target: [['cueTargetID', 'id']],
	arm: [['cueTargetID', 'id']],
	disarm: [['cueTargetID', 'id']],
	wait: [['duration', 'f']],
	memo: [],
	script: [],
}

/** Cue types whose content can't be written over OSC */
const ReadOnlyContent = {
	script: 'a Script cue\'s script can\'t be written over OSC (scriptSource is read only): paste it by hand',
}

/** Keys of a cue type, general ones first */
export function keysFor(type) {
	return [...GeneralKeys, ...(TypeKeys[type] ?? [])]
}

/** Flatten QLab's cue list tree: [{id, number, name, type, parent, index, cues}] keyed by unique ID */
export function flatten(cueLists) {
	const out = new Map()
	const walk = (list, parent) => {
		;(list ?? []).forEach((c, index) => {
			out.set(c.uniqueID, {
				id: c.uniqueID,
				number: c.number ?? '',
				name: c.name ?? c.listName ?? '',
				type: String(c.type ?? '').toLowerCase(),
				parent,
				index,
			})
			walk(c.cues, c.uniqueID)
		})
	}
	walk(cueLists, '')
	return out
}

/** The cues a copy covers in the source, in order (parents before children) */
export function cuesInScope(flat, scope, cueListId, selected) {
	const all = [...flat.values()]
	const childrenOf = (id) => all.filter((c) => c.parent === id).sort((a, b) => a.index - b.index)
	const withChildren = (id) => {
		const out = []
		const walk = (cid) => {
			for (const c of childrenOf(cid)) {
				out.push(c)
				walk(c.id)
			}
		}
		walk(id)
		return out
	}
	if (scope === 'workspace') {
		const lists = all.filter((c) => c.parent === '')
		return lists.flatMap((l) => [l, ...withChildren(l.id)])
	}
	if (scope === 'cuelist') {
		const list = flat.get(cueListId) ?? all.find((c) => c.parent === '')
		return list ? [list, ...withChildren(list.id)] : []
	}
	// selected cues, with what's inside them; a selected cue inside another selected one counts once
	const ids = new Set()
	const out = []
	for (const id of selected) {
		for (const c of [flat.get(id), ...withChildren(id)]) {
			if (c && !ids.has(c.id)) {
				ids.add(c.id)
				out.push(c)
			}
		}
	}
	return out
}

/** An OSC argument for a value of a key's kind */
export function oscArg(kind, value) {
	switch (kind) {
		case 'b':
			return { type: 'i', value: value ? 1 : 0 }
		case 'i':
			return { type: 'i', value: Math.round(Number(value) || 0) }
		case 'f':
			return { type: 'f', value: Number(value) || 0 }
		default:
			return { type: 's', value: value === undefined || value === null ? '' : typeof value === 'string' ? value : JSON.stringify(value) }
	}
}

function same(a, b) {
	if (typeof a === 'number' || typeof b === 'number') return Math.abs(Number(a) - Number(b)) < 1e-6
	if (typeof a === 'boolean' || typeof b === 'boolean') return !!a === !!b
	return JSON.stringify(a ?? '') === JSON.stringify(b ?? '')
}

/**
 * Copy cues from one machine to another.
 * @param {object} src - source QLabMachine
 * @param {object} dst - target QLabMachine
 * @param {object} opts
 * @param {'update'|'rebuild'} opts.mode
 * @param {'workspace'|'cuelist'|'selected'} opts.scope
 * @param {string} [opts.cueList] - source cue list ID for scope 'cuelist' ('' = the source's own cue list setting)
 * @param {'skip'|'refuse'|'copy'} opts.running
 * @param {(level: string, msg: string) => void} opts.log
 * @param {(text: string) => void} [opts.progress]
 * @returns {Promise<{created: number, changed: number, deleted: number, skipped: number, problems: string[]}>}
 */
export async function copyCues(src, dst, opts) {
	const { mode, scope, running, log } = opts
	const progress = opts.progress ?? (() => {})
	const result = { created: 0, changed: 0, deleted: 0, skipped: 0, problems: [] }
	const problem = (text) => {
		result.problems.push(text)
		log('warn', `Copy ${src.fixedName} to ${dst.fixedName}: ${text}`)
	}
	if (src === dst) throw new Error('the source and target are the same machine')
	if (!src.isConnected || !src.useTCP) throw new Error(`${src.fixedName} isn't connected over TCP`)
	if (!dst.isConnected || !dst.useTCP) throw new Error(`${dst.fixedName} isn't connected over TCP`)

	progress('Reading cues')
	const srcLists = await src.request('/cueLists', [], { timeout: 10000 })
	const dstLists = await dst.request('/cueLists', [], { timeout: 10000 })
	if (srcLists.status !== 'ok') throw new Error(`${src.fixedName} didn't send its cue lists (${srcLists.status})`)
	if (dstLists.status !== 'ok') throw new Error(`${dst.fixedName} didn't send its cue lists (${dstLists.status})`)
	const sFlat = flatten(srcLists.data)
	const dFlat = flatten(dstLists.data)
	const sCues = cuesInScope(sFlat, scope, opts.cueList || src.cl || '', src.selectedCues ?? [])
	if (sCues.length === 0) throw new Error('nothing to copy in that scope')

	const isRunning = (id) => !!(dst.wsCues[id]?.isRunning || dst.wsCues[id]?.isPaused)
	const runningNow = [...dFlat.keys()].filter(isRunning)
	if (running === 'refuse' && runningNow.length > 0) {
		throw new Error(`refused: ${runningNow.length} cue(s) running on ${dst.fixedName}`)
	}

	// source unique ID -> target unique ID
	const map = new Map()
	const byNumber = new Map([...dFlat.values()].filter((c) => c.number !== '').map((c) => [c.number, c]))
	const used = new Set()
	const match = (s) => {
		if (s.parent === '') {
			// cue lists: by name
			const list = [...dFlat.values()].find((d) => d.parent === '' && d.name === s.name && !used.has(d.id))
			return list ?? null
		}
		if (s.number !== '') {
			const d = byNumber.get(s.number)
			if (d && d.type === s.type && !used.has(d.id)) return d
		}
		const parent = map.get(s.parent)
		const siblings = [...dFlat.values()].filter((d) => d.parent === parent && d.type === s.type && !used.has(d.id))
		return siblings.find((d) => d.name === s.name && d.number === s.number) ?? null
	}

	// Rebuild: delete the target's cues in scope (not cue lists themselves)
	if (mode === 'rebuild') {
		progress('Clearing target')
		for (const s of sCues) {
			const d = match(s)
			if (d) map.set(s.id, d.id)
		}
		const targets = new Set()
		for (const s of sCues) {
			const d = map.get(s.id)
			if (!d) continue
			if (s.parent === '') {
				// everything inside a matched cue list goes
				for (const c of dFlat.values()) if (c.parent === d) targets.add(c.id)
			} else targets.add(d)
		}
		for (const id of targets) {
			if (running !== 'copy' && isRunning(id)) {
				result.skipped++
				continue
			}
			await dst.request(`/delete_id/${id}`).catch((e) => problem(`couldn't delete cue ${id} (${e.message})`))
			dFlat.delete(id)
			result.deleted++
		}
		map.clear()
		used.clear()
		byNumber.clear()
		for (const c of dFlat.values()) if (c.number !== '') byNumber.set(c.number, c)
	}

	progress('Copying')
	const pointers = []
	let done = 0
	for (const s of sCues) {
		done++
		if (done % 10 === 0) progress(`Copying ${done}/${sCues.length}`)
		if (ReadOnlyContent[s.type]) problem(`cue ${s.number || s.name}: ${ReadOnlyContent[s.type]}`)
		let d = match(s)
		let created = false
		if (d && running !== 'copy' && isRunning(d.id)) {
			used.add(d.id)
			map.set(s.id, d.id)
			result.skipped++
			continue
		}
		if (!d) {
			const parent = s.parent === '' ? '' : map.get(s.parent)
			if (s.parent !== '' && !parent) {
				problem(`cue ${s.number || s.name}: its group or cue list wasn't copied, so it was left out`)
				continue
			}
			const made = await dst.request('/new', [{ type: 's', value: s.type }], { timeout: 5000 }).catch((e) => ({ status: 'error', data: e.message }))
			if (made.status !== 'ok' || typeof made.data !== 'string' || made.data === '') {
				problem(`couldn't create a ${s.type} cue for ${s.number || s.name} (${made.status === 'denied' ? 'the passcode needs Edit access' : made.data ?? made.status})`)
				continue
			}
			d = { id: made.data, number: '', name: '', type: s.type, parent, index: s.index }
			if (parent !== '') {
				dst.send(`/move/${d.id}`, [
					{ type: 'i', value: s.index },
					{ type: 's', value: parent },
				])
			}
			created = true
			result.created++
		}
		used.add(d.id)
		map.set(s.id, d.id)

		// values
		const keys = keysFor(s.type)
		const keyList = [{ type: 's', value: JSON.stringify(keys.map(([k]) => k)) }]
		const sv = await src.request(`/cue_id/${s.id}/valuesForKeys`, keyList).catch(() => null)
		if (sv?.status !== 'ok') {
			problem(`couldn't read cue ${s.number || s.name}`)
			continue
		}
		const dv = created ? { data: {} } : await dst.request(`/cue_id/${d.id}/valuesForKeys`, keyList).catch(() => ({ data: {} }))
		let changed = false
		for (const [key, kind] of keys) {
			const value = sv.data?.[key]
			if (value === undefined || value === null) continue
			if (kind === 'id') {
				pointers.push({ to: d.id, key, from: value })
				continue
			}
			if (!created && mode === 'update' && same(value, dv.data?.[key])) continue
			dst.send(`/cue_id/${d.id}/${key}`, [oscArg(kind, value)])
			changed = true
		}
		// levels: main and outputs (row 0)
		if (['audio', 'mic', 'video', 'camera', 'fade'].includes(s.type)) {
			const sl = await src.request(`/cue_id/${s.id}/sliderLevels`).catch(() => null)
			const dl = created ? null : await dst.request(`/cue_id/${d.id}/sliderLevels`).catch(() => null)
			if (sl?.status === 'ok' && Array.isArray(sl.data)) {
				sl.data.forEach((db, col) => {
					if (!created && mode === 'update' && Array.isArray(dl?.data) && same(db, dl.data[col])) return
					dst.send(`/cue_id/${d.id}/level/0/${col}`, [{ type: 'f', value: Number(db) }])
					changed = true
				})
			}
		}
		if (!created && changed) result.changed++
	}

	// cues that point at other cues: point at the copies
	for (const p of pointers) {
		const to = map.get(p.from)
		if (to) dst.send(`/cue_id/${p.to}/${p.key}`, [{ type: 's', value: to }])
		else problem(`a cue points at ${p.from}, which wasn't copied, so it was left pointing nowhere new`)
	}
	progress('Done')
	return result
}
