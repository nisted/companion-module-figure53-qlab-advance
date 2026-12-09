import * as Colors from './colors.js'
import * as Choices from './choices.js'
import { cleanCueNumber, parseChannelList } from './common.js'
import { Regex } from '@companion-module/base'

// actions for QLab module
export function compileActionDefinitions(self) {
	const sendCommand = self.sendCommand
	/**
	 * Format time argument for OSC
	 * @param {Object} action - action object from callback, must have a 'time' option
	 * @param {Object} context - context object from callback
	 * @returns {OSCArgument} OSC formatted argument for time
	 */
	const getTimeArg = async (action, context) => {
		let optTime = await context.parseVariablesInString(action.options.time)
		optTime = parseFloat(optTime)

		return {
			type: optTime.isInteger ? 'i' : 'f',
			value: optTime,
		}
	}

	/**
	 * Calculate toggle value or forced on/off
	 * @param {*} oldVal - Flag is on or off
	 * @param {*} opt - Desired value
	 * @returns {Integer}
	 */
	const setToggle = (oldVal, opt) => {
		const o = parseInt(+opt)
		return 2 === o ? 1 - parseInt(+oldVal) : o
	}

	// build list of actions
	return {
		go: {
			name: 'GO',
			options: [],
			callback: async (action, context) => {
				await sendCommand(action, '/go')
			},
		},
		audition_go: {
			name: 'Audition GO',
			description: 'QLab 5 ONLY',
			options: [],
			callback: async (action, context) => {
				await sendCommand(action, '/auditionGo')
			},
		},
		stop: {
			name: 'Stop',
			options: [],
			callback: async (action, context) => {
				await sendCommand(action, '/stop')
			},
		},
		new_Go: {
			name: 'Go Cue(s)',
			description: 'GO with optional cue selection',
			options: [
				{
					type: 'dropdown',
					label: 'Scope',
					id: 'scope',
					default: 'D',
					choices: Choices.CUE_SCOPE,
				},
				{
					type: 'textinput',
					label: 'Cue Number',
					id: 'q_num',
					default: self.wsCues[self.nextCue]?.qNumber,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'N'
					},
				},
				{
					type: 'textinput',
					label: 'Cue ID',
					id: 'q_id',
					default: self.wsCues[self.nextCue]?.uniqueID,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'I'
					},
				},
			],
			callback: async (action, context) => {
				const opt = action.options
				const scope = opt.scope
				let cmd = '/go'
				let pfx = ''

				switch (scope) {
					case 'S':
						pfx = '/cue/selected'
						break
					case 'N':
						let qnum = await context.parseVariablesInString(opt.q_num.trim())
						pfx = `/cue/${qnum}`
						break
					case 'I':
						let qid = await context.parseVariablesInString(opt.q_id.trim())
						pfx = `/cue_id/${qid}`
				}
				await sendCommand(action, pfx + cmd)
			},
		},
		new_auditGo: {
			name: 'Audition Cue(s)',
			description: 'Audition with optional cue selection. QLab5 only',
			options: [
				{
					type: 'dropdown',
					label: 'Scope',
					id: 'scope',
					default: 'D',
					choices: Choices.CUE_SCOPE,
				},
				{
					type: 'textinput',
					label: 'Cue Number',
					id: 'q_num',
					default: self.wsCues[self.nextCue]?.qNumber,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'N'
					},
				},
				{
					type: 'textinput',
					label: 'Cue ID',
					id: 'q_id',
					default: self.wsCues[self.nextCue]?.uniqueID,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'I'
					},
				},
			],
			callback: async (action, context) => {
				const opt = action.options
				const scope = opt.scope
				let cmd = '/auditionGo'
				let pfx = ''

				switch (scope) {
					case 'S':
						pfx = '/cue/selected'
						break
					case 'N':
						let qnum = await context.parseVariablesInString(opt.q_num.trim())
						pfx = `/cue/${qnum}`
						break
					case 'I':
						let qid = await context.parseVariablesInString(opt.q_id.trim())
						pfx = `/cue_id/${qid}`
				}
				await sendCommand(action, pfx + cmd)
			},
		},
		new_stop: {
			name: 'Stop Cue(s)',
			description: 'Stop with optional cue selection',
			options: [
				{
					type: 'dropdown',
					label: 'Scope',
					id: 'scope',
					default: 'D',
					choices: Choices.CUE_SCOPE,
				},
				{
					type: 'textinput',
					label: 'Cue Number',
					id: 'q_num',
					default: self.wsCues[self.nextCue]?.qNumber,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'N'
					},
				},
				{
					type: 'textinput',
					label: 'Cue ID',
					id: 'q_id',
					default: self.wsCues[self.nextCue]?.uniqueID,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'I'
					},
				},
			],
			callback: async (action, context) => {
				const opt = action.options
				const scope = opt.scope
				let cmd = '/stop'
				let pfx = ''

				switch (scope) {
					case 'S':
						pfx = '/cue/selected'
						break
					case 'N':
						let qnum = await context.parseVariablesInString(opt.q_num.trim())
						pfx = `/cue/${qnum}`
						break
					case 'I':
						let qid = await context.parseVariablesInString(opt.q_id.trim())
						pfx = `/cue_id/${qid}`
				}
				await sendCommand(action, pfx + cmd)
			},
		},
		new_loadAt: {
			name: 'Load Cue(s) At',
			description: 'Load to Time with optional cue selection',
			options: [
				{
					type: 'dropdown',
					label: 'Mode',
					id: 'mode',
					default: 'S',
					choices: Choices.TIME_MODE,
				},
				{
					type: 'dropdown',
					label: 'Scope',
					id: 'scope',
					default: 'D',
					choices: Choices.CUE_SCOPE,
				},
				{
					type: 'textinput',
					label: 'Cue Number',
					id: 'q_num',
					default: self.wsCues[self.nextCue]?.qNumber,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'N'
					},
				},
				{
					type: 'textinput',
					label: 'Cue ID',
					id: 'q_id',
					default: self.wsCues[self.nextCue]?.uniqueID,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'I'
					},
				},
				{
					type: 'textinput',
					label: 'Hour',
					id: 'hh',
					length: 2,
					default: 0,
					useVariables: true,
					regex: Regex.NUMBER,
					isVisible: (options, data) => {
						return options.mode === 'S'
					},
				},
				{
					type: 'textinput',
					label: 'Minute',
					id: 'mm',
					length: 2,
					default: 0,
					useVariables: true,
					regex: Regex.NUMBER,
					isVisible: (options, data) => {
						return options.mode === 'S'
					},
				},
				{
					type: 'textinput',
					label: 'Seconds',
					id: 'ss',
					default: 0,
					useVariables: true,
					regex: Regex.SIGNED_FLOAT,
				},
			],
			callback: async (action, context) => {
				const opt = action.options
				const scope = opt.scope
				let cmd = '/loadAt'
				let pfx = ''
				let sfx = opt.mode == 'D' ? '/-' : opt.mode == 'I' ? '/+' : ''

				switch (scope) {
					case 'S':
						pfx = '/cue/selected'
						break
					case 'N':
						let qnum = await context.parseVariablesInString(opt.q_num.trim())
						pfx = `/cue/${qnum}`
						break
					case 'I':
						let qid = await context.parseVariablesInString(opt.q_id.trim())
						pfx = `/cue_id/${qid}`
				}

				let s = parseFloat(await context.parseVariablesInString(opt.ss))
				let args = []

				if (opt.mode === 'S') {
					let h = parseInt(await context.parseVariablesInString(opt.hh))
					let m = parseInt(await context.parseVariablesInString(opt.mm))
					if (Math.abs(h) + Math.abs(m) > 0) {
						args.push({ type: 'i', value: h })
						args.push({ type: 'i', value: m })
					}
				}
				args.push({ type: 'f', value: s })

				await sendCommand(action, pfx + cmd + sfx, args)
			},
		},
		select: {
			name: 'Select Cue',
			description: 'Sets the Selection to a Cue(id)',
			options: [
				{
					type: 'dropdown',
					label: 'Scope',
					id: 'scope',
					default: 'N',
					choices: [
						{ id: 'N', label: 'Cue Number' },
						{ id: 'I', label: 'Cue ID' },
					],
				},
				{
					type: 'textinput',
					label: 'Cue Number',
					id: 'q_num',
					default: self.wsCues[self.nextCue]?.qNumber,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'N'
					},
				},
				{
					type: 'textinput',
					label: 'Cue ID',
					id: 'q_id',
					default: self.wsCues[self.nextCue]?.uniqueID,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'I'
					},
				},
			],
			callback: async (action, context) => {
				const opt = action.options
				const scope = opt.scope
				let cmd = '/select'
				let sfx = ''

				switch (scope) {
					case 'N':
						let qnum = await context.parseVariablesInString(opt.q_num.trim())
						sfx = `/${qnum}`
						break
					case 'I':
						let qid = await context.parseVariablesInString(opt.q_id.trim())
						sfx = `_id/${qid}`
				}
				await sendCommand(action, cmd + sfx)
			},
		},
		add_slice: {
			name: 'Add Slice',
			options: [],
			callback: async (action, context) => {
				await sendCommand(action, '/cue/selected/addSliceMarker')
			},
		},
		previous: {
			name: 'Previous Cue',
			options: [
				{
					type: 'checkbox',
					label: 'Sequence?',
					id: 'seq',
					default: false,
					tooltip:
						'On: move by sequence (QLab\'s previousSequence: skips cues that auto-continue or auto-follow). Off (default): one cue at a time.',
				},
				{
					// QLab Rebel (#176)
					type: 'dropdown',
					label: 'Move',
					id: 'what',
					default: 'playhead',
					choices: [
						{ id: 'playhead', label: 'Playhead' },
						{ id: 'selection', label: 'Selection' },
					],
					tooltip:
						'Playhead (default): moves the playhead, as before. Selection: moves the selected cue instead (/select/previous); ' +
						'Sequence? is not used then. If the workspace locks the selection to the playhead, both move.',
				},
			],
			callback: async (action, context) => {
				if (action.options.what === 'selection') {
					await sendCommand(action, '/select/previous', [], true)
					return
				}
				const seq = !!action.options.seq ? 'Sequence' : ''
				await sendCommand(action, '/playhead/previous' + seq)
			},
		},
		next: {
			name: 'Next Cue',
			options: [
				{
					type: 'checkbox',
					label: 'Sequence?',
					id: 'seq',
					default: false,
					tooltip:
						'On: move by sequence (QLab\'s nextSequence: skips cues that auto-continue or auto-follow). Off (default): one cue at a time.',
				},
				{
					// QLab Rebel (#176)
					type: 'dropdown',
					label: 'Move',
					id: 'what',
					default: 'playhead',
					choices: [
						{ id: 'playhead', label: 'Playhead' },
						{ id: 'selection', label: 'Selection' },
					],
					tooltip:
						'Playhead (default): moves the playhead, as before. Selection: moves the selected cue instead (/select/next); ' +
						'Sequence? is not used then. If the workspace locks the selection to the playhead, both move.',
				},
			],
			callback: async (action, context) => {
				if (action.options.what === 'selection') {
					await sendCommand(action, '/select/next', [], true)
					return
				}
				const seq = !!action.options.seq ? 'Sequence' : ''
				await sendCommand(action, '/playhead/next' + seq)
			},
		},
		pause: {
			name: 'Pause',
			options: [],
			callback: async (action, context) => {
				await sendCommand(action, '/pause')
			},
		},
		resume: {
			name: 'Resume',
			options: [],
			callback: async (action, context) => {
				await sendCommand(action, '/resume')
			},
		},
		togglePause: {
			name: 'Toggle Pause',
			options: [],
			callback: async (action, context) => {
				await sendCommand(action, '/cue/active/togglePause')
			},
		},
		new_togglePause: {
			name: 'Pause/Resume toggle with optional Cue selection',
			options: [
				{
					type: 'dropdown',
					label: 'Scope',
					id: 'scope',
					default: 'D',
					choices: Choices.FB_SCOPE,
				},
				{
					type: 'textinput',
					label: 'Cue Number',
					id: 'q_num',
					default: self.wsCues[self.nextCue]?.qNumber,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'N'
					},
				},
				{
					type: 'textinput',
					label: 'Cue ID',
					id: 'q_id',
					default: self.wsCues[self.nextCue]?.uniqueID,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'I'
					},
				},
			],
			callback: async (action, context) => {
				const opt = action.options
				const scope = opt.scope
				let cmd = ''
				let pfx = ''

				switch (scope) {
					case 'D':
						pfx = '/cue/playhead/'
						cmd = self.wsCues[self.nextCue]?.isPaused ? 'resume' : 'pause'
						break
					case 'R':
						let rc = self.runningCue
						cmd = self.runningCue.isPaused ? 'resume' : 'pause'
						pfx = `/cue/active/`
						break
					case 'N':
						let qnum = await context.parseVariablesInString(opt.q_num.trim())
						pfx = `/cue/${qnum}/`
						cmd = self.wsCues[self.cueByNum[qnum]].isPaused ? 'resume' : 'pause'
						break
					case 'I':
						let qid = await context.parseVariablesInString(opt.q_id.trim())
						pfx = `/cue_id/${qid}/`
						cmd = self.wsCues[qid].isPaused ? 'resume' : 'pause'
				}
				await sendCommand(action, pfx + cmd)
			},
		},
		stopSelected: {
			name: 'Stop selected',
			options: [],
			callback: async (action, context) => {
				await sendCommand(action, '/cue/selected/stop')
			},
		},
		new_panic: {
			name: 'Panic Cue(s)',
			description: 'Panic cues, with optional time override',
			options: [
				{
					type: 'dropdown',
					label: 'Workspace',
					id: 'ws',
					default: '',
					useVariables: true,
					choices: [
						{ id: '', label: 'Default' },
						...Object.keys(self.wsList).reduce((res, i) => {
							res.push({ id: i, label: self.wsList[i].displayName + ` (${i})` })
							return res
						}, []),
					],
				},
				{
					type: 'dropdown',
					label: 'Cue List',
					id: 'cl',
					default: '',
					useVariables: true,
					choices: [
						{ id: '', label: 'Default' },
						...Object.keys(self.cueList).reduce((res, i) => {
							res.push({ id: i, label: self.wsCues[i].qName + ` (${i})` })
							return res
						}, []),
					],
				},
				{
					type: 'checkbox',
					label: 'Custom Time?',
					id: 'myTime',
					default: false,
				},
				{
					type: 'textinput',
					tooltip: 'Panic/Fade time in seconds, can be fractional',
					label: 'Time (in Seconds)',
					id: 'time',
					default: 1,
					useVariables: true,
					isVisible: (options, data) => {
						return options.myTime
					},
				},
				{
					type: 'dropdown',
					label: 'Scope',
					id: 'scope',
					default: 'D',
					choices: Choices.SSP_SCOPE,
				},
				{
					type: 'textinput',
					label: 'Cue Number',
					id: 'q_num',
					default: self.wsCues[self.nextCue]?.qNumber,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'N'
					},
				},
				{
					type: 'textinput',
					label: 'Cue ID',
					id: 'q_id',
					default: self.wsCues[self.nextCue]?.uniqueID,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'I'
					},
				},
			],
			callback: async (action, context) => {
				const opt = action.options
				const scope = opt.scope
				const ws = opt.ws == '' ? '' : await context.parseVariablesInString(opt.ws)
				const cl = opt.cl == '' ? '' : await context.parseVariablesInString(opt.cl)
				const args = opt.myTime == '' ? [] : await getTimeArg(action, context)
				let cmd = '/panic' + (opt.myTime ? 'InTime' : '')
				let pfx = ''

				switch (scope) {
					case 'S':
						pfx = '/cue/selected'
						break
					case 'N':
						let qnum = await context.parseVariablesInString(opt.q_num.trim())
						pfx = `/cue/${qnum}`
						break
					case 'I':
						let qid = await context.parseVariablesInString(opt.q_id.trim())
						pfx = `/cue_id/${qid}`
				}
				if (cl != '') {
					pfx = `/cue_id/${cl}` + pfx
				}
				if (ws != '') {
					pfx = `/workspace/${ws}` + pfx
				}

				await sendCommand(action, pfx + cmd, args, true)
			},
		},
		panic: {
			name: 'Panic (ALL)',
			options: [],
			callback: async (action, context) => {
				await sendCommand(action, '/panic')
			},
		},
		panicInTime: {
			name: 'Panic (ALL) In Time',
			options: [
				{
					type: 'textinput',
					label: 'Time in Seconds',
					id: 'time',
					default: 0,
					useVariables: true,
				},
			],
			callback: async (action, context) => {
				const timeArg = await getTimeArg(action, context)
				await sendCommand(action, '/panicInTime', timeArg)
			},
		},
		reset: {
			name: 'Reset',
			options: [],
			callback: async (action, context) => {
				await sendCommand(action, '/reset')
			},
		},
		load: {
			name: 'Load Cue',
			options: [],
			callback: async (action, context) => {
				await sendCommand(action, '/cue/selected/load')
			},
		},
		preview: {
			name: 'Preview',
			options: [],
			callback: async (action, context) => {
				await sendCommand(action, '/cue/selected/preview')
			},
		},
		audition_preview: {
			name: 'Audition Preview',
			description: 'QLab5 ONLY',
			options: [],
			callback: async (action, context) => {
				await sendCommand(action, '/cue/selected/auditionPreview')
			},
		},
		goto: {
			name: 'Go To (cue)',
			options: [
				{
					type: 'textinput',
					label: 'Cue',
					id: 'cue',
					default: self.wsCues[self.nextCue]?.qNumber,
					useVariables: true,
				},
			],
			callback: async (action, context) => {
				const optCue = await context.parseVariablesInString(action.options.cue)
				await sendCommand(action, '/playhead/' + optCue)
			},
		},
		start: {
			name: 'Start (cue)',
			options: [
				{
					type: 'textinput',
					label: 'Cue',
					id: 'cue',
					default: '1',
					useVariables: true,
				},
			],
			callback: async (action, context) => {
				const optCue = await context.parseVariablesInString(action.options.cue)
				await sendCommand(action, '/cue/' + optCue + '/start')
			},
		},
		stop_cue: {
			name: 'Stop (cue)',
			options: [
				{
					type: 'textinput',
					label: 'Cue',
					id: 'cue',
					default: '1',
					useVariables: true,
				},
			],
			callback: async (action, context) => {
				const optCue = await context.parseVariablesInString(action.options.cue)
				await sendCommand(action, '/cue/' + optCue + '/stop')
			},
		},
		panic_cue: {
			name: 'Panic (Cue)',
			options: [
				{
					type: 'textinput',
					label: 'Cue',
					id: 'cue',
					useVariables: true,
				},
			],
			callback: async (action, context) => {
				const optCue = await context.parseVariablesInString(action.options.cue)
				await sendCommand(action, '/cue/' + optCue + '/panic')
			},
		},
		panicInTime_cue: {
			name: 'Panic (Cue) In Time',
			options: [
				{
					type: 'textinput',
					label: 'Cue',
					id: 'cue',
					useVariables: true,
				},
				{
					type: 'textinput',
					label: 'Time in Seconds',
					id: 'time',
					default: 0,
					useVariables: true,
				},
			],
			callback: async (action, context) => {
				const optCue = await context.parseVariablesInString(action.options.cue)
				const timeArg = await getTimeArg(action, context)
				await sendCommand(action, '/cue/' + optCue + '/panicInTime', timeArg)
			},
		},
		audition_go_cue: {
			name: 'Audition Cue',
			description: 'QLab5 ONLY',
			options: [
				{
					type: 'textinput',
					label: 'Cue',
					id: 'cue',
					default: '1',
					useVariables: true,
				},
			],
			callback: async (action, context) => {
				const optCue = await context.parseVariablesInString(action.options.cue)
				await sendCommand(action, '/cue/' + optCue + '/audition')
			},
		},
		audition_go_id: {
			name: 'Audition Cue ID',
			description: 'QLab5 ONLY',
			options: [
				{
					type: 'textinput',
					label: 'Cue',
					id: 'cueId',
					default: '1',
					useVariables: true,
				},
			],
			callback: async (action, context) => {
				const optCueId = await context.parseVariablesInString(action.options.cueId)
				await sendCommand(action, '/cue_id/' + optCueId + '/audition')
			},
		},
		goto_id: {
			name: 'Goto (Cue ID)',
			options: [
				{
					type: 'textinput',
					label: 'Cue ID',
					id: 'cueId',
					default: self.nextCue,
					useVariables: true,
				},
			],
			callback: async (action, context) => {
				const optCueId = await context.parseVariablesInString(action.options.cueId)
				await sendCommand(action, `/playhead${self.phID}/` + optCueId)
			},
		},
		start_id: {
			name: 'Start (Cue ID)',
			options: [
				{
					type: 'textinput',
					label: 'Cue ID',
					id: 'cueId',
					default: self.nextCue,
					useVariables: true,
				},
			],
			callback: async (action, context) => {
				const optCueId = await context.parseVariablesInString(action.options.cueId)
				await sendCommand(action, '/cue_id/' + optCueId + '/start')
			},
		},
		stop_id: {
			name: 'Stop (Cue ID)',
			options: [
				{
					type: 'textinput',
					label: 'Cue ID',
					id: 'cueId',
					default: self.nextCue,
					useVariables: true,
				},
			],
			callback: async (action, context) => {
				const optCueId = await context.parseVariablesInString(action.options.cueId)
				await sendCommand(action, '/cue_id/' + optCueId + '/stop')
			},
		},
		panic_id: {
			name: 'Panic (Cue ID)',
			options: [
				{
					type: 'textinput',
					label: 'Cue ID',
					id: 'cueId',
					default: self.nextCue,
					useVariables: true,
				},
			],
			callback: async (action, context) => {
				const optCueId = await context.parseVariablesInString(action.options.cueId)
				await sendCommand(action, '/cue_id/' + optCueId + '/panic')
			},
		},
		panicInTime_id: {
			name: 'Panic (Cue ID) In Time',
			options: [
				{
					type: 'textinput',
					label: 'Cue ID',
					id: 'cueId',
					default: self.nextCue,
					useVariables: true,
				},
				{
					type: 'textinput',
					label: 'Time in Seconds',
					id: 'time',
					default: 0,
					useVariables: true,
				},
			],
			callback: async (action, context) => {
				const optCueId = await context.parseVariablesInString(action.options.cueId)
				const timeArg = await getTimeArg(action, context)
				await sendCommand(action, '/cue_id/' + optCueId + '/panicInTime', timeArg)
			},
		},
		liveFadePreview: {
			name: 'Live Fade Preview mode',
			options: [
				{
					type: 'dropdown',
					label: 'Mode',
					id: 'onOff',
					default: 1,
					choices: Choices.TOGGLE,
				},
			],
			callback: async (action, context) => {
				await sendCommand(action, '/liveFadePreview', {
					type: 'i',
					value: setToggle(self.liveFadePreview, action.options.onOff),
				})
			},
		},
		showMode: {
			name: 'Show mode',
			options: [
				{
					type: 'dropdown',
					label: 'Mode',
					id: 'onOff',
					default: 1,
					choices: Choices.TOGGLE,
				},
			],
			callback: async (action, context) => {
				await sendCommand(action, '/showMode', {
					type: 'i',
					value: setToggle(self.showMode, action.options.onOff),
				})
			},
		},
		auditMode: {
			name: 'Audition',
			description: `QLab 5 sets 'Always Audition' mode\nOtherwise Show/Hide 'Audition Window'`,
			options: [
				{
					type: 'dropdown',
					label: 'Mode',
					id: 'onOff',
					default: 1,
					choices: Choices.TOGGLE,
				},
			],
			callback: async (action, context) => {
				const act = self.qVer < 5 ? '/auditionWindow' : '/alwaysAudition'
				await sendCommand(action, act, {
					type: 'i',
					value: setToggle(self.auditMode, action.options.onOff),
				})
			},
		},
		auditWindows: {
			name: 'Audition Monitors',
			description: 'QLab 5 only, open/close ALL audition monitors',
			options: [
				{
					type: 'dropdown',
					label: 'Mode',
					id: 'onOff',
					default: 1,
					choices: Choices.TOGGLE,
				},
			],
			callback: async (action, context) => {
				await sendCommand(action, '/auditionMonitors', {
					type: 'i',
					value: setToggle(self.auditMonitors, action.options.onOff),
				})
			},
		},
		overrideWindow: {
			name: 'Override Controls Window',
			options: [
				{
					type: 'dropdown',
					label: 'Mode',
					id: 'onOff',
					default: 1,
					choices: Choices.TOGGLE,
				},
			],
			callback: async (action, context) => {
				await sendCommand(action, '/overrideWindow', {
					type: 'i',
					value: setToggle(self.overrideWindow, action.options.onOff),
				})
			},
		},
		overrides: {
			name: 'Master Override',
			options: [
				{
					type: 'dropdown',
					label: 'Override',
					id: 'which',
					default: Choices.OVERRIDE[0].id,
					choices: Choices.OVERRIDE,
				},
				{
					type: 'dropdown',
					label: 'Mode',
					id: 'onOff',
					default: 1,
					choices: Choices.TOGGLE,
				},
			],
			callback: async (action, context) => {
				await sendCommand(action, '/overrides/' + action.options.which, {
					type: 'i',
					value: setToggle(self.overrides[action.options.which], action.options.onOff),
				})
			},
		},
		minGo: {
			name: 'Minimum Go',
			options: [
				{
					type: 'textinput',
					tooltip: 'Double Go Protection Time',
					label: 'Time in Seconds',
					id: 'time',
					default: 0,
					useVariables: true,
				},
			],
			callback: async (action, context) => {
				const timeArg = await getTimeArg(action, context)
				await sendCommand(action, '/settings/general/minGoTime', timeArg)
			},
		},

		//
		// cue adjust actions

		cue_name: {
			name: 'Set Cue Name',
			options: [
				{
					type: 'dropdown',
					label: 'Scope',
					id: 'scope',
					default: 'D',
					choices: Choices.CUE_SCOPE,
				},
				{
					type: 'textinput',
					label: 'Cue Number',
					id: 'q_num',
					default: self.wsCues[self.nextCue]?.qNumber,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'N'
					},
				},
				{
					type: 'textinput',
					label: 'Cue ID',
					id: 'q_id',
					default: self.wsCues[self.nextCue]?.uniqueID,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'I'
					},
				},
				{
					type: 'textinput',
					label: 'Name',
					id: 'q_name',
					useVariables: true,
				},
			],
			callback: async (action, context) => {
				const opt = action.options
				const scope = opt.scope
				let cmd = '/name'
				let q_name = await context.parseVariablesInString(opt.q_name.trim())
				let pfx = ''

				switch (scope) {
					case 'S':
						pfx = '/cue/selected'
						break
					case 'N':
						let qnum = await context.parseVariablesInString(opt.q_num.trim())
						pfx = `/cue/${qnum}`
						break
					case 'I':
						let qid = await context.parseVariablesInString(opt.q_id.trim())
						pfx = `/cue_id/${qid}`
				}
				await sendCommand(action, pfx + cmd, { type: 's', value: q_name })
			},
		},

		new_prewait: {
			name: 'Adjust Pre wait',
			description: 'Set/Adjust Prewait time',
			options: [
				{
					type: 'dropdown',
					label: 'Mode',
					id: 'mode',
					default: 'S',
					choices: Choices.TIME_MODE,
				},
				{
					type: 'dropdown',
					label: 'Scope',
					id: 'scope',
					default: 'D',
					choices: Choices.CUE_SCOPE,
				},
				{
					type: 'textinput',
					label: 'Cue Number',
					id: 'q_num',
					default: self.wsCues[self.nextCue]?.qNumber,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'N'
					},
				},
				{
					type: 'textinput',
					label: 'Cue ID',
					id: 'q_id',
					default: self.wsCues[self.nextCue]?.uniqueID,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'I'
					},
				},
				{
					type: 'textinput',
					label: 'Hour',
					id: 'hh',
					length: 2,
					default: 0,
					useVariables: true,
					regex: Regex.NUMBER,
					isVisible: (options, data) => {
						return options.mode === 'S'
					},
				},
				{
					type: 'textinput',
					label: 'Minute',
					id: 'mm',
					length: 2,
					default: 0,
					useVariables: true,
					regex: Regex.NUMBER,
					isVisible: (options, data) => {
						return options.mode === 'S'
					},
				},
				{
					type: 'textinput',
					label: 'Seconds',
					id: 'ss',
					default: 0,
					useVariables: true,
					regex: Regex.SIGNED_FLOAT,
				},
			],
			callback: async (action, context) => {
				const opt = action.options
				const scope = opt.scope
				let cmd = '/preWait'
				let pfx = ''
				let sfx = opt.mode == 'D' ? '/-' : opt.mode == 'I' ? '/+' : ''

				switch (scope) {
					case 'S':
						pfx = '/cue/selected'
						break
					case 'N':
						let qnum = await context.parseVariablesInString(opt.q_num.trim())
						pfx = `/cue/${qnum}`
						break
					case 'I':
						let qid = await context.parseVariablesInString(opt.q_id.trim())
						pfx = `/cue_id/${qid}`
				}

				let s = parseFloat(await context.parseVariablesInString(opt.ss))
				let args = []

				if (opt.mode === 'S') {
					let h = parseInt(await context.parseVariablesInString(opt.hh))
					let m = parseInt(await context.parseVariablesInString(opt.mm))
					if (Math.abs(h) + Math.abs(m) > 0) {
						args.push({ type: 'i', value: h })
						args.push({ type: 'i', value: m })
					}
				}
				args.push({ type: 'f', value: s })

				await sendCommand(action, pfx + cmd + sfx, args)
			},
		},
		new_duration: {
			name: 'Adjust Duration',
			description: 'Set/Adjust Duration time',
			options: [
				{
					type: 'dropdown',
					label: 'Mode',
					id: 'mode',
					default: 'S',
					choices: Choices.TIME_MODE,
				},
				{
					type: 'dropdown',
					label: 'Scope',
					id: 'scope',
					default: 'D',
					choices: Choices.CUE_SCOPE,
				},
				{
					type: 'textinput',
					label: 'Cue Number',
					id: 'q_num',
					default: self.wsCues[self.nextCue]?.qNumber,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'N'
					},
				},
				{
					type: 'textinput',
					label: 'Cue ID',
					id: 'q_id',
					default: self.wsCues[self.nextCue]?.uniqueID,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'I'
					},
				},
				{
					type: 'textinput',
					label: 'Hour',
					id: 'hh',
					length: 2,
					default: 0,
					useVariables: true,
					regex: Regex.NUMBER,
					isVisible: (options, data) => {
						return options.mode === 'S'
					},
				},
				{
					type: 'textinput',
					label: 'Minute',
					id: 'mm',
					length: 2,
					default: 0,
					useVariables: true,
					regex: Regex.NUMBER,
					isVisible: (options, data) => {
						return options.mode === 'S'
					},
				},
				{
					type: 'textinput',
					label: 'Seconds',
					id: 'ss',
					default: 0,
					useVariables: true,
					regex: Regex.SIGNED_FLOAT,
				},
			],
			callback: async (action, context) => {
				const opt = action.options
				const scope = opt.scope
				let cmd = '/duration'
				let pfx = ''
				let sfx = opt.mode == 'D' ? '/-' : opt.mode == 'I' ? '/+' : ''

				switch (scope) {
					case 'S':
						pfx = '/cue/selected'
						break
					case 'N':
						let qnum = await context.parseVariablesInString(opt.q_num.trim())
						pfx = `/cue/${qnum}`
						break
					case 'I':
						let qid = await context.parseVariablesInString(opt.q_id.trim())
						pfx = `/cue_id/${qid}`
				}

				let s = parseFloat(await context.parseVariablesInString(opt.ss))
				let args = []

				if (opt.mode === 'S') {
					let h = parseInt(await context.parseVariablesInString(opt.hh))
					let m = parseInt(await context.parseVariablesInString(opt.mm))
					if (Math.abs(h) + Math.abs(m) > 0) {
						args.push({ type: 'i', value: h })
						args.push({ type: 'i', value: m })
					}
				}
				args.push({ type: 'f', value: s })

				await sendCommand(action, pfx + cmd + sfx, args)
			},
		},
		new_postwait: {
			name: 'Adjust Post wait',
			description: 'Set/Adjust Postwait time',
			options: [
				{
					type: 'dropdown',
					label: 'Mode',
					id: 'mode',
					default: 'S',
					choices: Choices.TIME_MODE,
				},
				{
					type: 'dropdown',
					label: 'Scope',
					id: 'scope',
					default: 'D',
					choices: Choices.CUE_SCOPE,
				},
				{
					type: 'textinput',
					label: 'Cue Number',
					id: 'q_num',
					default: self.wsCues[self.nextCue]?.qNumber,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'N'
					},
				},
				{
					type: 'textinput',
					label: 'Cue ID',
					id: 'q_id',
					default: self.wsCues[self.nextCue]?.uniqueID,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'I'
					},
				},
				{
					type: 'textinput',
					label: 'Hour',
					id: 'hh',
					length: 2,
					default: 0,
					useVariables: true,
					regex: Regex.NUMBER,
					isVisible: (options, data) => {
						return options.mode === 'S'
					},
				},
				{
					type: 'textinput',
					label: 'Minute',
					id: 'mm',
					length: 2,
					default: 0,
					useVariables: true,
					regex: Regex.NUMBER,
					isVisible: (options, data) => {
						return options.mode === 'S'
					},
				},
				{
					type: 'textinput',
					label: 'Seconds',
					id: 'ss',
					default: 0,
					useVariables: true,
					regex: Regex.SIGNED_FLOAT,
				},
			],
			callback: async (action, context) => {
				const opt = action.options
				const scope = opt.scope
				let cmd = '/postWait'
				let pfx = ''
				let sfx = opt.mode == 'D' ? '/-' : opt.mode == 'I' ? '/+' : ''

				switch (scope) {
					case 'S':
						pfx = '/cue/selected'
						break
					case 'N':
						let qnum = await context.parseVariablesInString(opt.q_num.trim())
						pfx = `/cue/${qnum}`
						break
					case 'I':
						let qid = await context.parseVariablesInString(opt.q_id.trim())
						pfx = `/cue_id/${qid}`
				}

				let s = parseFloat(await context.parseVariablesInString(opt.ss))
				let args = []

				if (opt.mode === 'S') {
					let h = parseInt(await context.parseVariablesInString(opt.hh))
					let m = parseInt(await context.parseVariablesInString(opt.mm))
					if (Math.abs(h) + Math.abs(m) > 0) {
						args.push({ type: 'i', value: h })
						args.push({ type: 'i', value: m })
					}
				}
				args.push({ type: 'f', value: s })

				await sendCommand(action, pfx + cmd + sfx, args)
			},
		},
		new_level: {
			name: 'Adjust Audio Level',
			description: 'Set/Adjust the Main or Output level(s) of an Audio, Mic, Video or Fade cue',
			options: [
				{
					type: 'dropdown',
					label: 'Mode',
					id: 'mode',
					default: 'I',
					choices: Choices.LEVEL_MODE,
				},
				{
					type: 'dropdown',
					label: 'Scope',
					id: 'scope',
					default: 'S',
					choices: Choices.LEVEL_SCOPE,
				},
				{
					type: 'textinput',
					label: 'Cue Number',
					id: 'q_num',
					default: self.wsCues[self.nextCue]?.qNumber,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'N'
					},
				},
				{
					type: 'textinput',
					label: 'Cue ID',
					id: 'q_id',
					default: self.wsCues[self.nextCue]?.uniqueID,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'I'
					},
				},
				{
					type: 'dropdown',
					label: 'Level',
					id: 'chan',
					default: 'M',
					choices: Choices.LEVEL_CHANNEL,
				},
				{
					type: 'textinput',
					label: 'Output channel(s)',
					id: 'outputs',
					tooltip: 'Cue output numbers, separated by commas.\nRanges are allowed, for example 1,2,5-8',
					default: '1,2',
					useVariables: true,
					isVisible: (options, data) => {
						return options.chan === 'O'
					},
				},
				{
					type: 'textinput',
					label: 'Decibels',
					id: 'db',
					tooltip: 'Level or step in dB, decimals allowed.\nIn Set mode, -inf silences the level',
					default: '1',
					useVariables: true,
				},
				{
					type: 'checkbox',
					label: 'Live?',
					id: 'live',
					tooltip:
						'Change only the live level of a playing cue: the cue is not modified,\n' +
						'and the level returns to its saved value when the cue starts again or on Reset.\n' +
						'Requires only Control access. QLab 5 only.\n' +
						'Otherwise the saved cue level is changed, which also applies to a playing cue\n' +
						'(requires Edit access)',
					default: false,
				},
			],
			callback: async (action, context) => {
				const opt = action.options
				let pfx = ''

				switch (opt.scope) {
					case 'D':
						pfx = '/cue/playhead'
						break
					case 'R':
						pfx = '/cue/active'
						break
					case 'N':
						let qnum = await context.parseVariablesInString(opt.q_num.trim())
						pfx = `/cue/${qnum}`
						break
					case 'I':
						let qid = await context.parseVariablesInString(opt.q_id.trim())
						pfx = `/cue_id/${qid}`
						break
					default:
						pfx = '/cue/selected'
				}

				const chans =
					opt.chan === 'O' ? parseChannelList(await context.parseVariablesInString(opt.outputs)) : [0]
				if (chans.length == 0) {
					self.log('warn', `Adjust Audio Level: no valid output channels in '${opt.outputs}'`)
					return
				}

				const dbStr = (await context.parseVariablesInString(String(opt.db))).trim()
				// whole value must be a number, parseFloat would accept '-3 + 1' as -3
				const db = dbStr === '' ? NaN : Number(dbStr)
				let arg

				if (isFinite(db)) {
					arg = { type: 'f', value: db }
				} else if (opt.mode === 'S' && /^-inf/i.test(dbStr)) {
					// QLab sets -inf when given any string
					arg = { type: 's', value: '-inf' }
				} else {
					self.log('warn', `Adjust Audio Level: invalid level '${dbStr}'`)
					return
				}

				const sfx = opt.mode == 'D' ? '/-' : opt.mode == 'I' ? '/+' : ''
				// 'live' must be last, after any '/+' or '/-'
				const live = opt.live && self.qVer >= 5 ? '/live' : ''

				for (const ch of chans) {
					await sendCommand(action, `${pfx}/level/0/${ch}${sfx}${live}`, arg)
				}
				// QLab does not send an update for level changes made by OSC
				self.refreshLevels()
			},
		},

		prewait_dec: {
			name: 'Decrease Prewait',
			options: [
				{
					type: 'textinput',
					label: 'Time in seconds',
					id: 'time',
					default: 1,
					useVariables: true,
				},
			],
			callback: async (action, context) => {
				const timeArg = await getTimeArg(action, context)
				await sendCommand(action, '/cue/selected/preWait/-', timeArg)
			},
		},
		prewait_inc: {
			name: 'Increase Prewait',
			options: [
				{
					type: 'textinput',
					label: 'Time in seconds',
					id: 'time',
					default: 1,
					useVariables: true,
				},
			],
			callback: async (action, context) => {
				const timeArg = await getTimeArg(action, context)
				await sendCommand(action, '/cue/selected/preWait/+', timeArg)
			},
		},
		postwait_dec: {
			name: 'Decrease Postwait',
			options: [
				{
					type: 'textinput',
					label: 'Time in seconds',
					id: 'time',
					default: 1,
					useVariables: true,
				},
			],
			callback: async (action, context) => {
				const timeArg = await getTimeArg(action, context)
				await sendCommand(action, '/cue/selected/postWait/-', timeArg)
			},
		},
		postwait_inc: {
			name: 'Increase Postwait',
			options: [
				{
					type: 'textinput',
					label: 'Time in seconds',
					id: 'time',
					default: 1,
					useVariables: true,
				},
			],
			callback: async (action, context) => {
				const timeArg = await getTimeArg(action, context)
				await sendCommand(action, '/cue/selected/postWait/+', timeArg)
			},
		},
		duration_dec: {
			name: 'Decrease Duration',
			options: [
				{
					type: 'textinput',
					label: 'Time in seconds',
					id: 'time',
					default: 1,
					useVariables: true,
				},
			],
			callback: async (action, context) => {
				const timeArg = await getTimeArg(action, context)
				await sendCommand(action, '/cue/selected/duration/-', timeArg)
			},
		},
		duration_inc: {
			name: 'Increase Duration',
			options: [
				{
					type: 'textinput',
					label: 'Time in seconds',
					id: 'time',
					default: 1,
					useVariables: true,
				},
			],
			callback: async (action, context) => {
				const timeArg = await getTimeArg(action, context)
				await sendCommand(action, '/cue/selected/duration/+', timeArg)
			},
		},
		startTime_dec: {
			name: 'Decrease Start Time',
			options: [
				{
					type: 'textinput',
					label: 'Time in seconds',
					id: 'time',
					default: 1,
					useVariables: true,
				},
			],
			callback: async (action, context) => {
				const timeArg = await getTimeArg(action, context)
				await sendCommand(action, '/cue/selected/startTime/-', timeArg)
			},
		},
		startTime_inc: {
			name: 'Increase Start Time',
			options: [
				{
					type: 'textinput',
					label: 'Time in seconds',
					id: 'time',
					default: 1,
					useVariables: true,
				},
			],
			callback: async (action, context) => {
				const timeArg = await getTimeArg(action, context)
				await sendCommand(action, '/cue/selected/startTime/+', timeArg)
			},
		},
		endTime_dec: {
			name: 'Decrease End Time',
			options: [
				{
					type: 'textinput',
					label: 'Time in seconds',
					id: 'time',
					default: 1,
					useVariables: true,
				},
			],
			callback: async (action, context) => {
				const timeArg = await getTimeArg(action, context)
				await sendCommand(action, '/cue/selected/endTime/-', timeArg)
			},
		},
		endTime_inc: {
			name: 'Increase End Time',
			options: [
				{
					type: 'textinput',
					label: 'Time in seconds',
					id: 'time',
					default: 1,
					useVariables: true,
				},
			],
			callback: async (action, context) => {
				const timeArg = await getTimeArg(action, context)
				await sendCommand(action, '/cue/selected/endTime/+', timeArg)
			},
		},
		continue: {
			name: 'Set Continue Mode',
			options: [
				{
					type: 'dropdown',
					label: 'Continue Mode',
					id: 'contId',
					choices: Choices.CONTINUE_MODE,
				},
			],
			callback: async (action, context) => {
				await sendCommand(action, '/cue/selected/continueMode', {
					type: 'i',
					value: parseInt(action.options.contId),
				})
			},
		},
		arm: {
			name: 'Arm Cue',
			options: [
				{
					type: 'dropdown',
					label: 'Arm',
					id: 'armId',
					default: 1,
					choices: Choices.TOGGLE,
				},
			],
			callback: async (action, context) => {
				const nc = self.wsCues[self.nextCue]
				if (!nc) {
					return
				}
				await sendCommand(action, '/cue/selected/armed', {
					type: 'i',
					value: setToggle(nc.isArmed, action.options.armId),
				})
				// request immediate feedback
				await sendCommand(action, '/cue_id/selected/armed', [])
			},
		},
		new_arm: {
			name: 'Arm Cue(s)',
			description: 'Arm with optional cue selection',
			options: [
				{
					type: 'dropdown',
					label: 'Scope',
					id: 'scope',
					default: 'D',
					choices: Choices.CUE_SCOPE,
				},
				{
					type: 'dropdown',
					label: 'Arm',
					id: 'tog',
					default: 1,
					choices: Choices.TOGGLE,
				},
				{
					type: 'textinput',
					label: 'Cue Number',
					id: 'q_num',
					default: self.wsCues[self.nextCue]?.qNumber,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'N'
					},
				},
				{
					type: 'textinput',
					label: 'Cue ID',
					id: 'q_id',
					default: self.wsCues[self.nextCue]?.uniqueID,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'I'
					},
				},
			],
			callback: async (action, context) => {
				const opt = action.options
				const scope = opt.scope
				let cmd = '/armed'
				let req = opt.tog
				let pfx = ''
				let newVal = -1

				try {
					switch (scope) {
						case 'S':
							pfx = '/cue/selected'
							newVal = setToggle(self.wsCues[self.selectedCues[0]].isArmed, req)
							break
						case 'N':
							let qnum = await context.parseVariablesInString(opt.q_num.trim())
							pfx = `/cue/${qnum}`
							newVal = setToggle(self.wsCues[self.cueByNum[cleanCueNumber(qnum)]]?.isArmed, req)
							break
						case 'I':
							let qid = await context.parseVariablesInString(opt.q_id.trim())
							pfx = `/cue_id/${qid}`
							newVal = setToggle(self.wsCues[qid].isArmed, req)
							break
						default:
							pfx = '/cue/playhead'
							newVal = setToggle(self.wsCues[self.nextCue]?.isArmed, req)
					}
				} catch {
					return // bad cue number, id, no playhead, no selection
				}
				await sendCommand(action, pfx + cmd, {
					type: 'i',
					value: newVal,
				})
				await sendCommand(action, pfx + cmd, [])
			},
		},
		new_flag: {
			name: 'Flag Cue(s)',
			description: 'Flag with optional cue selection',
			options: [
				{
					type: 'dropdown',
					label: 'Scope',
					id: 'scope',
					default: 'D',
					choices: Choices.CUE_SCOPE,
				},
				{
					type: 'dropdown',
					label: 'Flag',
					id: 'tog',
					default: 1,
					choices: Choices.TOGGLE,
				},
				{
					type: 'textinput',
					label: 'Cue Number',
					id: 'q_num',
					default: self.wsCues[self.nextCue]?.qNumber,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'N'
					},
				},
				{
					type: 'textinput',
					label: 'Cue ID',
					id: 'q_id',
					default: self.wsCues[self.nextCue]?.uniqueID,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'I'
					},
				},
			],
			callback: async (action, context) => {
				const opt = action.options
				const scope = opt.scope
				let cmd = '/flagged'
				let req = opt.tog
				let pfx = ''
				let newVal = -1

				try {
					switch (scope) {
						case 'S':
							pfx = '/cue/selected'
							newVal = setToggle(self.wsCues[self.selectedCues[0]].isFlagged, req)
							break
						case 'N':
							let qnum = await context.parseVariablesInString(opt.q_num.trim())
							pfx = `/cue/${qnum}`
							newVal = setToggle(self.wsCues[self.cueByNum[cleanCueNumber(qnum)]]?.isFlagged, req)
							break
						case 'I':
							let qid = await context.parseVariablesInString(opt.q_id.trim())
							pfx = `/cue_id/${qid}`
							newVal = setToggle(self.wsCues[qid].isFlagged, req)
							break
						default:
							pfx = '/cue/playhead'
							newVal = setToggle(self.wsCues[self.nextCue]?.isFlagged, req)
					}
				} catch {
					return // bad cue number, id, no playhead, no selection
				}
				await sendCommand(action, pfx + cmd, {
					type: 'i',
					value: newVal,
				})
				await sendCommand(action, pfx + cmd, [])
			},
		},

		autoload: {
			name: 'Autoload Cue',
			options: [
				{
					type: 'dropdown',
					label: 'Autoload',
					id: 'autoId',
					default: 1,
					choices: Choices.TOGGLE,
				},
			],
			callback: async (action, context) => {
				const nc = self.wsCues[self.wsCues[self.selectedCues[0]]]
				if (!!nc) {
					return
				}
				await sendCommand(action, '/cue/selected/autoLoad', {
					type: 'i',
					value: setToggle(nc.autoLoad, action.options.autoId),
				})
			},
		},
		flagged: {
			name: 'Flag Cue',
			options: [
				{
					type: 'dropdown',
					label: 'Flagged',
					id: 'flagId',
					default: 1,
					choices: Choices.TOGGLE,
				},
			],
			callback: async (action, context) => {
				const nc = self.wsCues[self.selectedCues[0]]
				if (!nc) {
					return
				}
				await sendCommand(action, '/cue/selected/flagged', {
					type: 'i',
					value: setToggle(nc.isFlagged, action.options.flagId),
				})
			},
		},
		cueColor: {
			name: 'Set Selected Cue Color',
			options: [
				{
					type: 'dropdown',
					label: 'Color',
					id: 'colorId',
					choices: Colors.colorName,
				},
			],
			callback: async (action, context) => {
				await sendCommand(action, '/cue/selected/colorName', {
					type: 's',
					value: '' + action.options.colorId,
				})
			},
		},
		infiniteLoop: {
			name: 'Set selected to infinite loop',
			options: [
				{
					type: 'dropdown',
					label: 'on/off',
					id: 'choice',
					default: 1,
					choices: Choices.TOGGLE,
				},
			],
			callback: async (action, context) => {
				const nc = self.wsCues[self.selectedCues[0]]
				if (!!nc) {
					return
				}
				await sendCommand(action, '/cue/selected/infiniteLoop', {
					type: 'i',
					value: setToggle(nc.infiniteLoop, action.options.choice),
				})
			},
		},
		holdLastFrame: {
			name: 'Set selected to hold last frame',
			options: [
				{
					type: 'dropdown',
					label: 'on/off',
					id: 'choice',
					default: 1,
					choices: Choices.TOGGLE,
				},
			],
			callback: async (action, context) => {
				const nc = self.wsCues[self.selectedCues[0]]
				if (!!nc) {
					return
				}
				await sendCommand(action, '/cue/selected/holdLastFrame', {
					type: 'i',
					value: setToggle(nc.holdLastFrame, action.options.choice),
				})
			},
		},
		manual: {
			name: 'Send custom OSC command',
			description: 'Please consider filing a feature request',
			options: [
				{
					type: 'textinput',
					label: 'OSC Address',
					id: 'node',
					default: '',
					useVariables: true,
				},
				{
					type: 'dropdown',
					label: 'Argument Type',
					id: 'argType',
					default: 'n',
					choices: [
						{ id: 'n', label: 'None' },
						{ id: 's', label: 'String' },
						{ id: 'i', label: 'Integer' },
						{ id: 'f', label: 'Float' },
						{ id: 'm', label: 'Several (one line)' },
					],
					tooltip:
						'None (default), one String, Integer or Float, or Several: any number of arguments on one line (QLab Rebel).',
				},
				{
					// QLab Rebel (#201)
					type: 'textinput',
					label: 'Arguments',
					id: 'argM',
					default: '',
					useVariables: true,
					isVisible: (option, data) => {
						return option.argType === 'm'
					},
					tooltip:
						'Arguments separated by spaces. Text in "double quotes" is sent as a string (spaces allowed inside); ' +
						'whole numbers as integers; numbers with a decimal point as floats; anything else as a string. ' +
						'Example: "RGBW1.intensity" 10 sends a string and an integer.',
				},
				{
					type: 'textinput',
					label: 'String',
					id: 'argS',
					default: '',
					useVariables: true,
					isVisible: (option, data) => {
						return option.argType === 's'
					},
				},
				{
					type: 'textinput',
					label: 'Integer',
					id: 'argI',
					default: 0,
					useVariables: true,
					isVisible: (option, data) => {
						return option.argType === 'i'
					},
				},
				{
					type: 'textinput',
					label: 'Float',
					id: 'argF',
					default: 0.0,
					useVariables: true,
					isVisible: (option, data) => {
						return option.argType === 'f'
					},
				},
			],
			callback: async (action, context) => {
				let arg = []
				const argT = action.options.argType === 'n' ? '' : action.options.argType
				switch (argT) {
					case 's':
						arg = { type: argT, value: await context.parseVariablesInString(action.options.argS) }
						break
					case 'i':
						arg = {
							type: argT,
							value: parseInt(await context.parseVariablesInString(action.options.argI)),
						}
						break
					case 'f':
						arg = {
							type: argT,
							value: parseFloat(await context.parseVariablesInString(action.options.argF)),
						}
						break
					case 'm':
						arg = parseOscArguments(await context.parseVariablesInString(action.options.argM))
						break
				}
				const cmd = await context.parseVariablesInString(action.options.node)
				await sendCommand(action, cmd, arg)
			},
		},
		// QLab Rebel (#183): Playlist Group cues
		playlist: {
			name: 'Playlist control',
			description: 'Next, previous or jump to a cue in a Playlist Group cue; loop, shuffle and crossfade settings. QLab 5.',
			options: [
				{
					type: 'dropdown',
					label: 'Playlist cue',
					id: 'scope',
					default: 'R',
					choices: Choices.PLAYLIST_SCOPE,
					tooltip:
						'Which Playlist Group cue: Running (default: the running group), Playhead, Selected, a Cue Number or a Cue ID.',
				},
				{
					type: 'textinput',
					label: 'Cue Number',
					id: 'q_num',
					default: '',
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'N'
					},
					tooltip: 'The cue number of the Playlist Group cue.',
				},
				{
					type: 'textinput',
					label: 'Cue ID',
					id: 'q_id',
					default: '',
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'I'
					},
					tooltip: 'The unique ID of the Playlist Group cue.',
				},
				{
					type: 'dropdown',
					label: 'Do',
					id: 'what',
					default: 'next',
					choices: Choices.PLAYLIST_DO,
					tooltip:
						'Next (default) / Previous: start the next or previous cue in the playlist. Jump to: make a cue in the playlist ' +
						'the current one. Loop, Shuffle, Crossfade: turn on, off or toggle. Crossfade time: set it in seconds.',
				},
				{
					type: 'textinput',
					label: 'Cue in the playlist (number or ID)',
					id: 'item',
					default: '',
					useVariables: true,
					isVisible: (options, data) => {
						return options.what === 'jump'
					},
					tooltip: 'The cue number, or unique ID, of the cue inside the playlist to make current.',
				},
				{
					type: 'dropdown',
					label: 'Set',
					id: 'onoff',
					default: 2,
					choices: Choices.TOGGLE,
					isVisibleExpression:
						"$(options:what) == 'loop' || $(options:what) == 'shuffle' || $(options:what) == 'crossfade'",
					tooltip: 'On, Off, or Toggle (default).',
				},
				{
					type: 'textinput',
					label: 'Crossfade time (seconds)',
					id: 'xtime',
					default: '2',
					useVariables: true,
					isVisible: (options, data) => {
						return options.what === 'xtime'
					},
					tooltip: 'Seconds, decimals allowed, 0 or more. Default: 2.',
				},
			],
			callback: async (action, context) => {
				const opt = action.options
				let pfx
				switch (opt.scope) {
					case 'D':
						pfx = '/cue/playhead'
						break
					case 'S':
						pfx = '/cue/selected'
						break
					case 'N':
						pfx = `/cue/${String(opt.q_num).trim()}`
						break
					case 'I':
						pfx = `/cue_id/${String(opt.q_id).trim()}`
						break
					default:
						pfx = '/cue/active'
				}
				const toggle = async (key) => {
					const want = parseInt(+opt.onoff)
					let value = want
					if (want === 2) {
						const now = await self.request(`${pfx}/playlist/${key}`).catch(() => null)
						if (now?.status !== 'ok') {
							self.log('warn', `Playlist control: couldn't read ${key} to toggle it`)
							return
						}
						value = now.data ? 0 : 1
					}
					await sendCommand(action, `${pfx}/playlist/${key}`, { type: 'i', value }, true)
				}
				switch (opt.what) {
					case 'next':
					case 'previous':
						await sendCommand(action, `${pfx}/playlist/${opt.what}`, [], true)
						break
					case 'jump': {
						const item = String(opt.item).trim()
						if (item === '') {
							self.log('warn', 'Playlist control: no cue given to jump to')
							return
						}
						const isID = item.length > 20 && item.includes('-')
						await sendCommand(action, `${pfx}/playlist/currentCue${isID ? 'ID' : ''}`, { type: 's', value: item }, true)
						break
					}
					case 'loop':
						await toggle('doLoop')
						break
					case 'shuffle':
					case 'crossfade':
						// the same On/Off/Toggle as loop
						await toggle(opt.what === 'shuffle' ? 'doShuffle' : 'doCrossfade')
						break
					case 'xtime': {
						const t = Number(String(opt.xtime).trim())
						if (!Number.isFinite(t) || t < 0) {
							self.log('warn', `Playlist control: crossfade time "${opt.xtime}" isn't 0 or more seconds`)
							return
						}
						await sendCommand(action, `${pfx}/playlist/crossfade/duration`, { type: 'f', value: t }, true)
						break
					}
				}
			},
		},
		copyCueID: {
			name: 'Copy Unique Cue ID',
			options: [],
			callback: async (action, context) => {
				self.init_actions()
				self.init_feedbacks()
			},
		},
	}
}

/**
 * Arguments for 'Send custom OSC command' with several arguments (#201):
 * "quoted text" as strings, whole numbers as integers, decimals as floats, the rest as strings.
 */
export function parseOscArguments(text) {
	const out = []
	const re = /"((?:[^"\\]|\\.)*)"|(\S+)/g
	let m
	while ((m = re.exec(String(text ?? ''))) !== null) {
		if (m[1] !== undefined) {
			out.push({ type: 's', value: m[1].replace(/\\(.)/g, '$1') })
		} else if (/^[+-]?\d+$/.test(m[2])) {
			out.push({ type: 'i', value: parseInt(m[2], 10) })
		} else if (/^[+-]?(\d+\.\d*|\.\d+)$/.test(m[2])) {
			out.push({ type: 'f', value: parseFloat(m[2]) })
		} else {
			out.push({ type: 's', value: m[2] })
		}
	}
	return out
}
