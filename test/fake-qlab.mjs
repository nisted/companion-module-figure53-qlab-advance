// A pretend QLab 5 for tests: OSC over SLIP-framed TCP, answering the requests the module makes.
// Only as much of QLab as the tests need; replies follow the QLab 5 OSC dictionary's JSON form.
import net from 'node:net'

const END = 0xc0
const ESC = 0xdb
const ESC_END = 0xdc
const ESC_ESC = 0xdd
const pad4 = (n) => (4 - (n % 4)) % 4
function oscString(s) {
	const b = Buffer.from(s + '\0', 'utf8')
	return Buffer.concat([b, Buffer.alloc(pad4(b.length))])
}
function encode(address, args) {
	let tags = ','
	const parts = []
	for (const a of args) {
		tags += a.type
		if (a.type === 's') parts.push(oscString(String(a.value)))
		else if (a.type === 'i') {
			const b = Buffer.alloc(4)
			b.writeInt32BE(a.value | 0)
			parts.push(b)
		} else if (a.type === 'f') {
			const b = Buffer.alloc(4)
			b.writeFloatBE(Number(a.value))
			parts.push(b)
		}
	}
	return Buffer.concat([oscString(address), oscString(tags), ...parts])
}
function decode(buf) {
	let p = 0
	const str = () => {
		const e = buf.indexOf(0, p)
		const s = buf.toString('utf8', p, e)
		p = e + 1
		p += pad4(p)
		return s
	}
	const address = str()
	const tags = p < buf.length ? str() : ','
	const args = []
	for (const t of tags.slice(1)) {
		if (t === 's') args.push(str())
		else if (t === 'i') {
			args.push(buf.readInt32BE(p))
			p += 4
		} else if (t === 'f') {
			args.push(buf.readFloatBE(p))
			p += 4
		}
	}
	return { address, args }
}
function slip(b) {
	const out = [END]
	for (const x of b) {
		if (x === END) out.push(ESC, ESC_END)
		else if (x === ESC) out.push(ESC, ESC_ESC)
		else out.push(x)
	}
	out.push(END)
	return Buffer.from(out)
}

let nextId = 1
export function cue(type, number, name, extra = {}) {
	return {
		uniqueID: extra.uniqueID ?? `Q-${nextId++}-${type.replace(/\s/g, '')}-0000-0000-000000000000`,
		number,
		name,
		listName: name,
		type,
		colorName: 'none',
		secondColorName: 'none',
		useSecondColor: false,
		flagged: false,
		armed: true,
		notes: '',
		autoLoad: false,
		continueMode: 0,
		preWait: 0,
		postWait: 0,
		duration: 0,
		isRunning: false,
		isPaused: false,
		isLoaded: false,
		isBroken: false,
		isAuditioning: false,
		percentActionElapsed: 0,
		actionElapsed: 0,
		preWaitElapsed: 0,
		postWaitElapsed: 0,
		audioOutputPatchName: 'none',
		audioOutputPatchID: '',
		stageName: 'none',
		stageID: '',
		cues: [],
		...extra,
	}
}

export class FakeQLab {
	constructor({ passcode = '', workspace = 'WS-1', lists } = {}) {
		this.passcode = passcode
		this.workspace = workspace
		this.lists = lists ?? [cue('Cue List', '', 'Main Cue List', { cues: [] })]
		this.received = []
		this.sockets = new Set()
		this.audioPatches = [
			{ name: 'Patch 1', uniqueID: 'AP-1' },
			{ name: 'Patch 2', uniqueID: 'AP-2' },
		]
		this.stages = [{ name: 'Stage 1', uniqueID: 'ST-1' }]
		this.selected = []
		this.server = net.createServer((s) => this.connection(s))
	}

	async listen() {
		await new Promise((res) => this.server.listen(0, '127.0.0.1', res))
		this.port = this.server.address().port
		return this.port
	}

	async close() {
		for (const s of this.sockets) s.destroy()
		await new Promise((res) => this.server.close(res))
	}

	/** Every cue, flat, by unique ID */
	all() {
		const out = new Map()
		const walk = (list, parent) => {
			for (const c of list) {
				c.parent = parent
				out.set(c.uniqueID, c)
				walk(c.cues ?? [], c.uniqueID)
			}
		}
		walk(this.lists, '[root group of cue lists]')
		return out
	}

	commands() {
		return this.received.map((r) => r.address)
	}

	connection(s) {
		this.sockets.add(s)
		s.on('close', () => this.sockets.delete(s))
		const buf = []
		let esc = false
		s.on('data', (chunk) => {
			for (const x of chunk) {
				if (esc) {
					buf.push(x === ESC_END ? END : x === ESC_ESC ? ESC : x)
					esc = false
				} else if (x === ESC) esc = true
				else if (x === END) {
					if (buf.length) {
						const msg = decode(Buffer.from(buf))
						buf.length = 0
						this.handle(s, msg)
					}
				} else buf.push(x)
			}
		})
	}

	reply(s, address, data, status = 'ok') {
		const body = JSON.stringify({ workspace_id: this.workspace, address, status, data })
		s.write(slip(encode('/reply' + address, [{ type: 's', value: body }])))
	}

	update(address) {
		for (const s of this.sockets) s.write(slip(encode(address, [])))
	}

	handle(s, { address, args }) {
		this.received.push({ address, args, at: Date.now() })
		const a = address.replace(/^\/workspace\/[^/]+/, '')
		const cues = this.all()
		const parts = a.split('/').slice(1)
		const last = parts[parts.length - 1]
		if (a === '/version') return this.reply(s, address, '5.4.1')
		if (a === '/workspaces')
			return this.reply(s, address, [{ uniqueID: this.workspace, displayName: 'Show.qlab5', version: '5.4.1', port: this.port }])
		if (a === '/connect') {
			if (this.passcode && args[0] !== this.passcode) return this.reply(s, address, 'badpass')
			return this.reply(s, address, 'ok:')
		}
		if (a === '/updates') return this.reply(s, address, null)
		if (a === '/cueLists') return this.reply(s, address, this.lists)
		if (a === '/selectedCues') return this.reply(s, address, this.selected.map((id) => cues.get(id)).filter(Boolean))
		if (a === '/settings/audio/patchList') return this.reply(s, address, this.audioPatches)
		if (a === '/settings/video/stages') return this.reply(s, address, this.stages)
		if (['/showMode', '/alwaysAudition', '/auditionMonitors', '/overrideWindow', '/liveFadePreview'].includes(a))
			return this.reply(s, address, false)
		if (a === '/settings/general/minGoTime') return this.reply(s, address, 0)
		if (a === '/settings/audio/minVolume') return this.reply(s, address, -60)
		if (a.startsWith('/overrides/')) return this.reply(s, address, true)
		if (a === '/playheadID' || /\/playheadID$/.test(a)) return this.reply(s, address, 'none')
		if (a === '/cue/active/valuesForKeys') {
			const running = [...cues.values()].filter((c) => c.isRunning)
			if (running.length === 0) return this.reply(s, address, null, 'error')
			const keys = JSON.parse(args[0])
			// one reply per running cue, as for a valuesForKeys on each
			for (const c of running) {
				const data = {}
				for (const k of keys) data[k] = c[k] ?? (k === 'listName' ? c.name : undefined)
				this.reply(s, address, data)
			}
			return
		}
		if (a === '/new') {
			const made = cue(args[0], '', '')
			this.lists[0].cues.push(made)
			return this.reply(s, address, made.uniqueID)
		}
		if (parts[0] === 'move') {
			const id = parts[1]
			const [index, parent] = args
			const c = cues.get(id)
			const from = cues.get(c?.parent) ?? null
			const to = cues.get(parent)
			if (c && to) {
				const list = from ? from.cues : this.lists
				list.splice(list.indexOf(c), 1)
				to.cues.splice(index, 0, c)
			}
			return this.reply(s, address, null)
		}
		if (parts[0] === 'delete_id') {
			const c = cues.get(parts[1])
			const from = cues.get(c?.parent)
			if (c && from) from.cues.splice(from.cues.indexOf(c), 1)
			return this.reply(s, address, null)
		}
		if (parts[0] === 'cue_id') {
			const c = cues.get(parts[1])
			if (!c) return this.reply(s, address, null, 'error')
			if (last === 'valuesForKeys') {
				const keys = JSON.parse(args[0])
				const data = {}
				for (const k of keys) data[k] = c[k] ?? (k === 'listName' ? c.name : undefined)
				return this.reply(s, address, data)
			}
			if (last === 'children') return this.reply(s, address, c.cues ?? [])
			if (last === 'sliderLevels') return this.reply(s, address, c.levels ?? [0, 0, 0])
			if (parts[2] === 'level') {
				c.levels = c.levels ?? [0, 0, 0]
				c.levels[Number(parts[4])] = args[0]
				return this.reply(s, address, null)
			}
			if (parts.length === 3 && args.length === 1) {
				const k = parts[2]
				c[k] = typeof c[k] === 'boolean' ? !!args[0] : args[0]
				if (k === 'name') c.listName = args[0]
				return this.reply(s, address, null)
			}
			if (parts.length === 3 && args.length === 0) return this.reply(s, address, c[parts[2]])
			if (parts.length === 4 && args.length === 0) return this.reply(s, address, c[`${parts[2]}/${parts[3]}`])
		}
		// commands (go, stop, start...): no answer needed
	}
}
