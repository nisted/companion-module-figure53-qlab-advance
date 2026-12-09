// QLab Rebel: turning the official module's action and feedback definitions (base 1.x style)
// into base 2.x ones, and adding the Target and Delay fields.

/**
 * Base 2.x has no isVisible functions: turn the official module's simple ones into expressions.
 * Covers every form the module uses: options.x === 'y', options.x, !!options.x.
 * @returns {{expr: string, fields: string[]} | null}
 */
export function visibleToExpression(fn) {
	const src = String(fn)
	let m = /return\s+options?\.(\w+)\s*===\s*'([^']*)'/.exec(src)
	if (m) return { expr: `$(options:${m[1]}) == '${m[2]}'`, fields: [m[1]] }
	m = /return\s+(?:!!)?options?\.(\w+)\s*$/m.exec(src)
	if (m) return { expr: `$(options:${m[1]})`, fields: [m[1]] }
	return null
}

/** The option ids an isVisibleExpression reads */
export function fieldsInExpression(expr) {
	const out = []
	const re = /\$\(options:(\w+)\)/g
	let m
	while ((m = re.exec(String(expr))) !== null) out.push(m[1])
	return out
}

/**
 * Tidy one action's or feedback's options for base 2.x:
 * isVisible -> isVisibleExpression; fields those read can't be expressions (base 2.x rule);
 * text fields always have a text default; numbers in text defaults become text.
 */
export function convertOptions(options) {
	const out = options.map((o) => ({ ...o }))
	const readByVisibility = new Set()
	for (const o of out) {
		if (typeof o.isVisible === 'function') {
			const conv = visibleToExpression(o.isVisible)
			delete o.isVisible
			if (conv) {
				o.isVisibleExpression = conv.expr
				conv.fields.forEach((f) => readByVisibility.add(f))
			}
		} else if (o.isVisibleExpression) {
			fieldsInExpression(o.isVisibleExpression).forEach((f) => readByVisibility.add(f))
		}
		if (o.type === 'textinput') {
			o.default = o.default === undefined || o.default === null ? '' : String(o.default)
			delete o.length
		}
		if (o.type === 'dropdown' && o.default === undefined) o.default = o.choices?.[0]?.id ?? ''
	}
	for (const o of out) {
		if (readByVisibility.has(o.id)) o.disableAutoExpression = true
	}
	return out
}

/** Every option's default, for filling presets and upgrades (Companion 5 skips blank options) */
export function optionDefaults(options) {
	const out = {}
	for (const o of options) {
		if (o.type === 'static-text') continue
		out[o.id] = o.default ?? (o.type === 'checkbox' ? false : o.type === 'number' ? 0 : '')
	}
	return out
}

/** Text option values as text (an expression can hand over a number) */
export function textOptions(options, values) {
	const out = { ...values }
	for (const o of options) {
		if (o.type === 'textinput') out[o.id] = out[o.id] === undefined || out[o.id] === null ? '' : String(out[o.id])
	}
	return out
}

/** The 1.x callback context: options arrive already parsed in base 2.x */
export function legacyContext(context) {
	return {
		...context,
		type: context?.type,
		parseVariablesInString: async (text) => (text === undefined || text === null ? '' : String(text)),
	}
}
