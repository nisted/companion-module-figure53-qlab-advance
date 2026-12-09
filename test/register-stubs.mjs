// Tests run against stand-ins for @companion-module/base and osc (see test/stubs), so they need no
// Companion and no network: the real InstanceBase only works inside Companion.
import { register } from 'node:module'
register('./stub-loader.mjs', import.meta.url)
