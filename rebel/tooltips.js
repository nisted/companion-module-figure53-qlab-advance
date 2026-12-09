// QLab Rebel: tooltips for the official module's action and feedback options, which have few.
// Labels stay as upstream wrote them; each option gets a tooltip that says what it does,
// what values it takes and its default (Rebel standing rule 6).

const scopeText = {
	D: 'Playhead (the next cue to GO)',
	S: 'Selected (the selected cue(s) in QLab)',
	N: 'Cue Number (typed below)',
	I: 'Cue ID (the unique ID, typed below)',
	R: 'Running Cue(s)',
}

/** Tooltip for one option, or undefined to leave it alone */
function tooltipFor(kind, defId, defName, o) {
	switch (o.id) {
		case 'scope': {
			const list = (o.choices ?? []).map((c) => scopeText[c.id] ?? c.label).join('; ')
			return kind === 'feedback' ? `Which cue this looks at: ${list}.` : `Which cue(s) this acts on: ${list}.`
		}
		case 'q_num':
			return 'The QLab cue number, e.g. 1 or 2.5 (variables allowed). Starts as the playhead cue\'s number when the action is added.'
		case 'q_id':
			return "The cue's unique ID (as in the Cue ID variables, e.g. $(qlab:n_id)). Variables allowed."
		case 'mode':
			if (defId === 'new_level')
				return 'Set Level: make it the level below. Increase by / Decrease by: change it by the dB below. Default: Increase by.'
			return 'Set Time: make it exactly the time below. Increase by / Decrease by: add or take away the time below. Default: Set Time.'
		case 'hh':
			return 'Hours, a whole number, 0 or more (variables allowed). Only used with Set Time. Default: 0.'
		case 'mm':
			return 'Minutes, a whole number, 0 to 59 (variables allowed). Only used with Set Time. Default: 0.'
		case 'ss':
			return 'Seconds, decimals allowed (variables allowed). With Increase/Decrease, the amount to change by. Default: 0.'
		case 'ws':
			return 'Which workspace to panic: Default (the one set for each machine) or a workspace ID. Default: Default.'
		case 'cl':
			return 'Which cue list to panic: Default (the one set for each machine) or a cue list ID. Default: Default.'
		case 'myTime':
			return 'Off (default): QLab\'s own panic time. On: use the time below instead.'
		case 'time':
			if (defId === 'minGo') return 'The minimum time between GOs, in seconds, decimals allowed (variables allowed). Default: 0.'
			if (/panic/i.test(defId)) return 'Panic (fade out) time in seconds, decimals allowed (variables allowed).'
			return `How much to change by, in seconds, decimals allowed (variables allowed). Default: ${o.default ?? 1}.`
		case 'cue':
			return kind === 'feedback'
				? 'The QLab cue number to look at, e.g. 1 or 2.5 (variables allowed).'
				: 'The QLab cue number, e.g. 1 or 2.5 (variables allowed).'
		case 'cueId':
		case 'cueID':
			return "The cue's unique ID (variables allowed), e.g. from $(qlab:n_id)."
		case 'onOff':
			return `${defName}: On, Off, or Toggle. Default: On.`
		case 'which':
			return 'Which Master Override (the numbers say which QLab versions have it). Default: the first in the list.'
		case 'q_name':
			return 'The new name for the cue (variables allowed). Blank clears the name.'
		case 'chan':
			return 'Main: the cue\'s main level. Output channel(s): the outputs listed below. Default: Main.'
		case 'contId':
			return 'Do Not Continue, Auto Continue or Auto Follow, for the selected cue. Default: Do Not Continue.'
		case 'armId':
			return 'On (arm), Off (disarm) or Toggle, for the selected cue. Default: On.'
		case 'tog':
			return 'On, Off, or Toggle. Default: On.'
		case 'autoId':
			return 'Auto-load On, Off or Toggle, for the selected cue. Default: On.'
		case 'flagId':
			return 'On (flag), Off (unflag) or Toggle, for the selected cue. Default: On.'
		case 'colorId':
			return "The colour to give the selected cue (QLab's colour names). Default: the first in the list."
		case 'choice':
			return `${defName}: On, Off, or Toggle, for the selected cue. Default: On.`
		case 'node':
			return 'The OSC address to send to each machine, e.g. /cue/1/start (variables allowed). The workspace part is added for you.'
		case 'argS':
			return 'The text to send (variables allowed).'
		case 'argI':
			return 'A whole number to send (variables allowed). Default: 0.'
		case 'argF':
			return 'A number to send, decimals allowed (variables allowed). Default: 0.'
		case 'goMode':
			return 'Enabled (default): on while GO can be pressed. Disabled: on during the double-GO protection time.'
		case 'showMode':
			return 'Show (default), Edit or Audition: on while the workspace is in that mode.'
	}
	return undefined
}

/** Fill in missing tooltips; options that already have one keep it */
export function addTooltips(options, kind, defId, defName) {
	return options.map((o) => {
		if (o.tooltip || o.type === 'static-text') return o
		const tip = tooltipFor(kind, defId, defName, o)
		return tip ? { ...o, tooltip: tip } : o
	})
}
