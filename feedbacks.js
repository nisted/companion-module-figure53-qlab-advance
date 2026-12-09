import { combineRgb } from '@companion-module/base'
import * as Choices from './choices.js'
import { cleanCueNumber } from './common.js'

export function compileFeedbackDefinitions(self) {
	async function getScope(opt, ctx) {
		let cue
		switch (opt.scope) {
			case 'D':
				cue = self.nextCue
				break
			case 'R':
				cue = self.runningCue.uniqueID
				break
			case 'N':
				cue = self.cueByNum[cleanCueNumber(await ctx.parseVariablesInString(opt.q_num))]
				break
			case 'I':
				cue = await ctx.parseVariablesInString(opt.q_id)
		}
		return cue
	}
	return {
		playhead_bg: {
			type: 'advanced',
			name: 'Playhead Color for Background',
			description: 'Use the QLab color for the Playhead (next) cue as background',
			options: [
				{
					// QLab Rebel (#238)
					type: 'dropdown',
					label: 'Second colour',
					id: 'second',
					default: 'default',
					choices: Choices.SECOND_COLOUR,
					tooltip:
						'QLab 5 cues with "use second colour" switch to their second colour once they start. ' +
						'As the connection page says (default), On (show it), or Off (always the first colour).',
				},
			],
			callback: (feedback, context) => {
				const nc = self.wsCues[self.nextCue] ? self.colorOf(self.wsCues[self.nextCue], feedback.options.second) : 0
				return { bgcolor: nc }
			},
		},
		run_bg: {
			type: 'advanced',
			name: 'Running Que color for Background',
			description: 'Use the QLab color of the running cue as background',
			options: [
				{
					// QLab Rebel (#238)
					type: 'dropdown',
					label: 'Second colour',
					id: 'second',
					default: 'default',
					choices: Choices.SECOND_COLOUR,
					tooltip:
						'QLab 5 cues with "use second colour" switch to their second colour once they start. ' +
						'As the connection page says (default), On (show it), or Off (always the first colour).',
				},
			],
			callback: (feedback, context) => {
				return { bgcolor: self.colorOf(self.runningCue, feedback.options.second) }
			},
		},
		q_bg: {
			type: 'advanced',
			name: 'Cue Number color for background',
			description: 'Use the QLab color of the specified cue number as background',
			options: [
				{
					type: 'textinput',
					label: 'Cue Number',
					id: 'cue',
					useVariables: true,
					default: '',
				},
				{
					// QLab Rebel (#238)
					type: 'dropdown',
					label: 'Second colour',
					id: 'second',
					default: 'default',
					choices: Choices.SECOND_COLOUR,
					tooltip:
						'QLab 5 cues with "use second colour" switch to their second colour once they start. ' +
						'As the connection page says (default), On (show it), or Off (always the first colour).',
				},
			],
			callback: async (feedback, ctx) => {
				const tc = cleanCueNumber(await ctx.parseVariablesInString(feedback.options.cue))
				const q = self.wsCues[self.cueByNum[tc]]
				const bg = q ? self.colorOf(q, feedback.options.second) : self.cueColors[tc]
				return { bgcolor: bg || 0 }
			},
		},
		qid_bg: {
			type: 'advanced',
			name: 'Cue ID color for background',
			description: 'Use the QLab color of the specified cue ID as background',
			options: [
				{
					type: 'textinput',
					label: 'Cue ID',
					id: 'cueId',
					useVariables: true,
					default: self.nextCue,
				},
				{
					// QLab Rebel (#238)
					type: 'dropdown',
					label: 'Second colour',
					id: 'second',
					default: 'default',
					choices: Choices.SECOND_COLOUR,
					tooltip:
						'QLab 5 cues with "use second colour" switch to their second colour once they start. ' +
						'As the connection page says (default), On (show it), or Off (always the first colour).',
				},
			],
			callback: async (feedback, ctx) => {
				const tc = self.wsCues[await ctx.parseVariablesInString(feedback.options.cueId)]
				const bg = tc && self.colorOf(tc, feedback.options.second)
				return { bgcolor: bg || 0 }
			},
		},
		q_bg_color: {
			type: 'advanced',
			name: 'Cue color for background',
			description: 'Use QLab color of specified cue as background',
			options: [
				{
					type: 'dropdown',
					label: 'Scope',
					id: 'scope',
					default: 'N',
					choices: Choices.FB_SCOPE,
				},
				{
					type: 'textinput',
					label: 'Cue Number',
					id: 'q_num',
					useVariables: true,
					default: self.wsCues[self.nextCue]?.q_num,
					isVisible: (options, data) => {
						return options.scope === 'N'
					},
				},
				{
					type: 'textinput',
					label: 'Cue ID',
					id: 'q_id',
					useVariables: true,
					default: self.nextCue,
					isVisible: (options, data) => {
						return options.scope === 'I'
					},
				},
				{
					// QLab Rebel (#238)
					type: 'dropdown',
					label: 'Second colour',
					id: 'second',
					default: 'default',
					choices: Choices.SECOND_COLOUR,
					tooltip:
						'QLab 5 cues with "use second colour" switch to their second colour once they start. ' +
						'As the connection page says (default), On (show it), or Off (always the first colour).',
				},
			],
			callback: async (feedback, context) => {
				const opt = feedback.options
				const cue = await getScope(opt, context)
				const bg = cue && self.colorOf(self.wsCues[cue], opt.second)

				return { bgcolor: bg || 0 }
			},
		},
		q_armed: {
			type: 'boolean',
			name: 'Cue is Armed',
			description: 'Indicate on button when the specified cue is Armed',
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
					default: self.wsCues[self.nextCue]?.q_num,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'N'
					},
				},
				{
					type: 'textinput',
					label: 'Cue ID',
					id: 'q_id',
					default: self.nextCue,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'I'
					},
				},
			],
			defaultStyle: {
				bgcolor: combineRgb(0, 102, 0),
				color: combineRgb(255, 255, 255),
			},
			callback: async (feedback, context) => {
				const opt = feedback.options
				let cue = await getScope(opt, context)

				return self.wsCues[cue]?.isArmed
			},
		},
		q_selected: {
			type: 'boolean',
			name: 'Cue is Selected',
			description: 'Indicate on button when the specified cue is Selected',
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
					default: self.nextCue.q_num,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'N'
					},
				},
				{
					type: 'textinput',
					label: 'Cue ID',
					id: 'q_id',
					default: self.nextCue.q_id,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'I'
					},
				},
			],
			defaultStyle: {
				bgcolor: combineRgb(0, 0, 102),
				color: combineRgb(255, 255, 255),
			},
			callback: async (feedback, context) => {
				const opt = feedback.options
				let cue = await getScope(opt, context)

				return self.wsCues[cue]?.isSelected
			},
		},
		q_flagged: {
			type: 'boolean',
			name: 'Cue is Flagged',
			description: 'Indicate on button when the specified cue is Flagged',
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
					default: self.wsCues[self.nextCue]?.q_num,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'N'
					},
				},
				{
					type: 'textinput',
					label: 'Cue ID',
					id: 'q_id',
					default: self.nextCue,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'I'
					},
				},
			],
			defaultStyle: {
				bgcolor: combineRgb(0, 102, 0),
				color: combineRgb(255, 255, 255),
			},
			callback: async (feedback, context) => {
				const opt = feedback.options
				let cue = await getScope(opt, context)
				return self.wsCues[cue]?.isFlagged
			},
		},
		q_paused: {
			type: 'boolean',
			name: 'Cue is Paused',
			description: 'Indicate on button when the specified cue is Paused',
			options: [
				{
					type: 'dropdown',
					label: 'Scope',
					id: 'scope',
					default: 'R',
					choices: Choices.FB_SCOPE,
				},
				{
					type: 'textinput',
					label: 'Cue Number',
					id: 'q_num',
					default: self[self.nextCue]?.q_num,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'N'
					},
				},
				{
					type: 'textinput',
					label: 'Cue ID',
					id: 'q_id',
					default: self.nextCue,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'I'
					},
				},
			],
			defaultStyle: {
				bgcolor: combineRgb(102, 0, 102),
				color: combineRgb(255, 255, 255),
			},
			callback: async (feedback, context) => {
				const opt = feedback.options
				let cue = await getScope(opt, context)

				return self.wsCues[cue]?.isPaused
			},
		},
		q_running: {
			type: 'boolean',
			name: 'Cue is Running',
			description: 'Indicate on button when the specified cue is Running',
			options: [
				{
					type: 'dropdown',
					label: 'Scope',
					id: 'scope',
					default: 'N',
					choices: Choices.FB_SCOPE,
				},
				{
					type: 'textinput',
					label: 'Cue Number',
					id: 'q_num',
					default: self[self.nextCue]?.q_num,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'N'
					},
				},
				{
					type: 'textinput',
					label: 'Cue ID',
					id: 'q_id',
					default: self.nextCue,
					useVariables: true,
					isVisible: (options, data) => {
						return options.scope === 'I'
					},
				},
			],
			defaultStyle: {
				bgcolor: combineRgb(0, 102, 0),
				color: combineRgb(255, 255, 255),
			},
			callback: async (feedback, context) => {
				const opt = feedback.options
				let cue = await getScope(opt, context)

				return self.wsCues[cue]?.isRunning
			},
		},

		q_run: {
			type: 'boolean',
			name: 'Indicate Cue Number is running',
			description: 'Indicate on button when the specified cue is running',
			options: [
				{
					type: 'textinput',
					label: 'Cue Number',
					id: 'cue',
					useVariables: true,
					default: '',
				},
			],
			defaultStyle: {
				bgcolor: combineRgb(102, 0, 0),
				color: combineRgb(255, 255, 255),
			},
			callback: async (feedback, ctx) => {
				const opt = feedback.options
				const rqID = self.cueByNum[cleanCueNumber(await ctx.parseVariablesInString(opt.cue))]
				const rq = self.wsCues[rqID]
				return rq && rq.isRunning
			},
		},
		qid_run: {
			type: 'boolean',
			name: 'Indicate Cue ID is running',
			description: 'Indicate on button when cue ID is running',
			options: [
				{
					type: 'textinput',
					label: 'Cue ID',
					id: 'cueID',
					useVariables: true,
					default: self.nextCue,
				},
			],
			defaultStyle: {
				bgcolor: combineRgb(204, 0, 204),
				color: combineRgb(255, 255, 255),
			},
			callback: async (feedback, ctx) => {
				const opt = feedback.options
				const rq = self.wsCues[await ctx.parseVariablesInString(opt.cueID)]
				return rq && rq.isRunning
			},
		},

		any_run: {
			type: 'boolean',
			name: 'Indicate if any Cue is running',
			description: 'Indicate on button when any cue is running',
			options: [],
			defaultStyle: {
				bgcolor: combineRgb(0, 102, 0),
				color: combineRgb(255, 255, 255),
			},
			callback: (feedback, context) => {
				const rq = self.runningCue
				return rq && rq.isRunning
			},
		},
		min_go: {
			type: 'boolean',
			name: 'Indicate Go button Status',
			description: 'Indicate on Button when the Minimum Go Time is active',
			options: [
				{
					type: 'dropdown',
					label: 'Status?',
					id: 'goMode',
					default: '1',
					choices: [
						{ id: '0', label: 'Disabled' },
						{ id: '1', label: 'Enabled' },
					],
				},
			],
			defaultStyle: {
				color: combineRgb(255, 255, 255),
				bgcolor: combineRgb(0, 102, 0),
			},
			callback: (feedback, context) => {
				const options = feedback.options

				if (self.goDisabled && options.goMode == '0') {
					return true
				} else if (!self.goDisabled && options.goMode == '1') {
					return true
				} else {
					return false
				}
			},
		},
		ws_mode: {
			type: 'boolean',
			name: 'Indicate Workspace Mode',
			description: 'Indicate on Button QLab Show/Edit/Audition Mode',
			options: [
				{
					type: 'dropdown',
					label: 'Which Mode?',
					id: 'showMode',
					default: '1',
					choices: [
						{ id: '0', label: 'Edit' },
						{ id: '1', label: 'Show' },
						{ id: '2', label: 'Audition' },
					],
				},
			],
			defaultStyle: {
				color: combineRgb(255, 255, 255),
				bgcolor: combineRgb(0, 128, 0),
			},
			callback: (feedback, context) => {
				const options = feedback.options

				if (self.auditMode && options.showMode == '2') {
					return true
				} else if (self.showMode && options.showMode == '1') {
					return true
				} else if (!self.showMode && options.showMode == '0') {
					return true
				} else {
					return false
				}
			},
		},
		liveFadePreview: {
			type: 'boolean',
			name: 'Live Fade Preview',
			description: 'Set Button when Live Fade Preview is active ',
			options: [
				// {
				// 	type: 'dropdown',
				// 	label: 'Override',
				// 	id: 'which',
				// 	default: 1,
				// 	choices: Choices.ON_OFF,
				// },
			],
			defaultStyle: {
				color: combineRgb(255, 255, 255),
				bgcolor: combineRgb(0, 0, 102),
			},
			callback: (feedback, context) => {
				return !!self.liveFadePreview
			},
		},
		ws_audit: {
			type: 'boolean',
			name: 'Audit Monitors',
			description: 'Set Button when ALL Audit monitors are open',
			options: [
				// {
				// 	type: 'dropdown',
				// 	label: 'Override',
				// 	id: 'which',
				// 	default: 1,
				// 	choices: Choices.ON_OFF,
				// },
			],
			defaultStyle: {
				color: combineRgb(255, 255, 255),
				bgcolor: combineRgb(102, 0, 0),
			},
			callback: (feedback, context) => {
				return !!self.auditMonitors
			},
		},
		override: {
			type: 'boolean',
			name: 'Master Override',
			description: 'Set Button when Override is Active',
			options: [
				{
					type: 'dropdown',
					label: 'Override',
					id: 'which',
					default: Choices.OVERRIDE[0].id,
					choices: Choices.OVERRIDE,
				},
			],
			defaultStyle: {
				color: combineRgb(255, 255, 255),
				bgcolor: combineRgb(102, 0, 0),
			},
			callback: (feedback, context) => {
				const options = feedback.options

				return !self.overrides[options.which]
			},
		},
		// QLab Rebel: audio output patch (from PR #212 by paskateknikko) and video patch (stage)
		cue_audio_patch: patchFeedback(self, 'audio'),
		cue_video_patch: patchFeedback(self, 'video'),
		override_visible: {
			type: 'boolean',
			name: 'Override Window Visible',
			description: 'Set Button when Override Window is visible',
			options: [
				// {
				// 	type: 'dropdown',
				// 	label: 'Override',
				// 	id: 'which',
				// 	default: 1,
				// 	choices: Choices.ON_OFF,
				// },
			],
			defaultStyle: {
				color: combineRgb(255, 255, 255),
				bgcolor: combineRgb(102, 0, 0),
			},
			callback: (feedback, context) => {
				return !!self.overrideWindow
			},
		},
	}
}

/**
 * A boolean feedback: a cue's patch is the one picked on the button.
 * Audio: the cue's audio output patch. Video: the stage the cue is patched to.
 * Groups: the patch their cues share ("Multiple" never matches).
 */
function patchFeedback(self, kind) {
	const audio = kind === 'audio'
	const list = (audio ? self.audioPatches : self.videoStages) ?? []
	const what = audio ? 'audio output patch' : 'video patch (stage)'
	return {
		type: 'boolean',
		name: audio ? 'Cue Audio Output Patch Matches' : 'Cue Video Patch Matches',
		description: `On when the cue's ${what} is the one picked. Groups show the patch their cues share.`,
		options: [
			{
				type: 'dropdown',
				label: 'Cue',
				id: 'scope',
				default: 'S',
				choices: Choices.PATCH_SCOPE,
				tooltip: 'Which cue: Selected (default, the first selected cue), Running, Playhead, a Cue Number or a Cue ID.',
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
				tooltip: 'The cue number to check.',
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
				tooltip: 'The unique ID of the cue to check.',
			},
			{
				type: 'dropdown',
				label: audio ? 'Patch' : 'Video patch (stage)',
				id: 'patch',
				default: list[0]?.id ?? '',
				allowCustom: true,
				choices: list.map((p) => ({ id: p.id, label: p.name || p.id })),
				tooltip:
					`Pick from the ${audio ? 'patches' : 'stages'} QLab reports (read from the machine this feedback follows), or type a ` +
					`name or ID. "none" matches a cue that isn't patched.${audio ? '' : ' Video patching needs a QLab video licence.'}`,
			},
			{
				type: 'dropdown',
				label: 'Match by',
				id: 'match',
				default: 'default',
				choices: [
					{ id: 'default', label: 'As the connection page says' },
					{ id: 'id', label: 'ID' },
					{ id: 'name', label: 'Name' },
				],
				tooltip:
					'ID: survives renaming the patch in QLab. Name: matches the same patch name on any machine. ' +
					'As the connection page says (default).',
			},
		],
		defaultStyle: {
			bgcolor: combineRgb(0, 102, 0),
			color: combineRgb(255, 255, 255),
		},
		callback: async (feedback, context) => {
			const opt = feedback.options
			let id
			switch (opt.scope) {
				case 'R':
					id = self.runningCue?.uniqueID
					break
				case 'D':
					id = self.nextCue
					break
				case 'N':
					id = self.cueByNum[cleanCueNumber(String(opt.q_num ?? ''))]
					break
				case 'I':
					id = String(opt.q_id ?? '').trim()
					break
				default:
					id = self.selectedCues?.[0]
			}
			if (!id || !self.wsCues[id]) return false
			const cue = self.patchOf(id, kind)
			if (cue.multiple) return false
			const wanted = String(opt.patch ?? '').trim()
			const patches = (kind === 'audio' ? self.audioPatches : self.videoStages) ?? []
			if (wanted.toLowerCase() === 'none' || wanted === '') return cue.id === '' && cue.name === ''
			const byName = (opt.match === 'default' ? self.host_.patchMatchDefault() : opt.match) === 'name'
			const picked = patches.find((p) => p.id === wanted) ?? patches.find((p) => p.name === wanted)
			if (byName) {
				const name = picked ? picked.name : wanted
				return cue.name !== '' && cue.name === name
			}
			const pid = picked ? picked.id : wanted
			return cue.id !== '' ? cue.id === pid : picked !== undefined && cue.name === picked.name
		},
	}
}
