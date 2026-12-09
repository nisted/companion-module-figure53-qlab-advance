// Test stand-in for osc.js: OSC 1.0 over SLIP-framed TCP, same surface as osc.js's TCPSocketPort/UDPPort.
import net from 'node:net'
import { EventEmitter } from 'node:events'
const END = 0xc0, ESC = 0xdb, ESC_END = 0xdc, ESC_ESC = 0xdd
function pad4(n) { return (4 - (n % 4)) % 4 }
function oscString(s) { const b = Buffer.from(s + '\0', 'utf8'); return Buffer.concat([b, Buffer.alloc(pad4(b.length))]) }
export function encode(msg) {
	const args = msg.args ?? []
	const list = Array.isArray(args) ? args : [args]
	let tags = ','; const parts = []
	for (const a of list) {
		const t = a.type
		tags += t
		if (t === 's') parts.push(oscString(String(a.value)))
		else if (t === 'i') { const b = Buffer.alloc(4); b.writeInt32BE(a.value | 0); parts.push(b) }
		else if (t === 'f') { const b = Buffer.alloc(4); b.writeFloatBE(Number(a.value)); parts.push(b) }
		else if (t === 'T' || t === 'F' || t === 'N') { /* no data */ }
		else throw new Error('stub osc: type ' + t)
	}
	return Buffer.concat([oscString(msg.address), oscString(tags), ...parts])
}
export function decode(buf) {
	let p = 0
	const str = () => { const e = buf.indexOf(0, p); const s = buf.toString('utf8', p, e); p = e + 1; p += pad4(p); return s }
	const address = str(); const tags = p < buf.length ? str() : ','
	const args = []
	for (const t of tags.slice(1)) {
		if (t === 's') args.push({ type: 's', value: str() })
		else if (t === 'i') { args.push({ type: 'i', value: buf.readInt32BE(p) }); p += 4 }
		else if (t === 'f') { args.push({ type: 'f', value: buf.readFloatBE(p) }); p += 4 }
		else if (t === 'T') args.push({ type: 'T', value: true })
		else if (t === 'F') args.push({ type: 'F', value: false })
	}
	return { address, args }
}
export function slip(b) {
	const out = [END]
	for (const x of b) { if (x === END) out.push(ESC, ESC_END); else if (x === ESC) out.push(ESC, ESC_ESC); else out.push(x) }
	out.push(END); return Buffer.from(out)
}
export class SlipReader {
	constructor(cb) { this.cb = cb; this.buf = []; this.esc = false }
	push(chunk) {
		for (const x of chunk) {
			if (this.esc) { this.buf.push(x === ESC_END ? END : x === ESC_ESC ? ESC : x); this.esc = false }
			else if (x === ESC) this.esc = true
			else if (x === END) { if (this.buf.length) { this.cb(Buffer.from(this.buf)); this.buf = [] } }
			else this.buf.push(x)
		}
	}
}
class TCPSocketPort extends EventEmitter {
	constructor(o) { super(); this.options = o }
	open() {
		const s = net.connect(this.options.port, this.options.address)
		this.socket = s
		const r = new SlipReader((b) => { try { this.emit('message', decode(b)) } catch (e) { this.emit('error', e) } })
		s.on('connect', () => this.emit('ready'))
		s.on('data', (d) => r.push(d))
		s.on('error', (e) => this.emit('error', e))
		s.on('close', () => this.emit('close'))
	}
	send(msg) { this.socket?.write(slip(encode(msg))) }
	close() { this.socket?.destroy() }
}
class UDPPort extends EventEmitter {
	constructor(o) { super(); this.options = o }
	open() { setImmediate(() => this.emit('ready')) }
	send() {}
	close() { this.emit('close') }
}
export default { TCPSocketPort, UDPPort, encode, decode, slip, SlipReader }
