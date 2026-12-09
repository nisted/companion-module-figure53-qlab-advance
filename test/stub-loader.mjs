const stubs = {
	'@companion-module/base': new URL('./stubs/companion-module-base.mjs', import.meta.url).href,
	osc: new URL('./stubs/osc.mjs', import.meta.url).href,
}
export async function resolve(specifier, context, next) {
	if (stubs[specifier]) return { url: stubs[specifier], shortCircuit: true }
	return next(specifier, context)
}
