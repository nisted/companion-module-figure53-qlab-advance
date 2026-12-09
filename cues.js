import * as Colors from './colors.js'

class Cue {
	uniqueID = ''
	qName = '[none]'
	qNumber = ''
	qType = null
	qMode = null
	isLoaded = false
	isBroken = false
	isRunning = false
	isPaused = false
	isArmed = false
	isFlagged = false
	isAuditioning = false
	isSelected = false
	continueMode = 0
	infiniteLoop = false
	holdLastFrame = false
	autoLoad = false
	duration = 0
	pctElapsed = 0
  elapsed = 0
  preWait = 0
  postWait = 0
  elapsed = 0
	startedAt = -1
	qColor = 0
	qColorName = ''
	qOrder = -1
	qParent = ''
	qList = ''
	Notes = ''
	// QLab Rebel additions
	qColor2 = 0
	qColorName2 = ''
	useSecondColor = false
	audioPatchName = ''
	audioPatchID = ''
	stageName = ''
	stageID = ''
	preWaitElapsed = 0
	postWaitElapsed = 0
	remaining = 0
	total = 0
	preWaitLeft = 0
	postWaitLeft = 0

	constructor(j, self) {
		if (j != undefined) {
			JSONtoCue(this, j, self)
		}
	}
}

function JSONtoCue(newCue, j, self) {
	newCue.uniqueID = j.uniqueID
	newCue.qName = j.listName == '' ? '[none]' : j.listName
	newCue.qNumber = j.number
	newCue.qColorName = j.colorName
	newCue.qType = String(j.type ?? '').toLowerCase()
	newCue.qMode = j.mode,
	newCue.isRunning = j.isRunning
	newCue.isAuditioning = j.isAuditioning
	newCue.isLoaded = j.isLoaded
	newCue.isBroken = j.isBroken
	newCue.isPaused = j.isPaused
	newCue.isFlagged = j.flagged
	newCue.isArmed = j.armed
	newCue.autoLoad = j.autoLoad
	newCue.continueMode = j.continueMode
	newCue.infiniteLoop = j.infiniteLoop
	newCue.holdLastFrame = j.holdLastFrame
	newCue.duration = j.duration
	newCue.qParent = j.parent
	newCue.pctElapsed = j.percentActionElapsed
  newCue.elapsed = j.actionElapsed
  newCue.preWait = j.preWait
  newCue.postWait = j.postWait
	// QLab Rebel: second colour (#238), patches (PR #212 and video), times (#235, #211)
	newCue.qColorName2 = j.secondColorName || ''
	newCue.qColor2 = newCue.qColorName2 ? (Colors.colorRGB[newCue.qColorName2.toLowerCase().replaceAll(' ', '')] ?? 0) : 0
	newCue.useSecondColor = !!j.useSecondColor
	newCue.audioPatchName = j.audioOutputPatchName == null || j.audioOutputPatchName === 'none' ? '' : String(j.audioOutputPatchName)
	newCue.audioPatchID = j.audioOutputPatchID == null ? '' : String(j.audioOutputPatchID)
	newCue.stageName = j.stageName == null || j.stageName === 'none' ? '' : String(j.stageName)
	newCue.stageID = j.stageID == null ? '' : String(j.stageID)
	newCue.preWaitElapsed = Number(j.preWaitElapsed) || 0
	newCue.postWaitElapsed = Number(j.postWaitElapsed) || 0
	newCue.total = Number(j.duration) || 0
	newCue.remaining = Math.max(0, newCue.total - (Number(j.actionElapsed) || 0))
	newCue.preWaitLeft = Math.max(0, (Number(j.preWait) || 0) - newCue.preWaitElapsed)
	newCue.postWaitLeft = Math.max(0, (Number(j.postWait) || 0) - newCue.postWaitElapsed)
	if (j.notes) {
		newCue.Notes = j.notes.slice(0, 20)
	}

	newCue.qColor = Colors.colorRGB[String(j.colorName ?? 'none').toLowerCase().replaceAll(' ', '')]

	const isExistingQ = newCue.uniqueID in self.wsCues

	if (isExistingQ) {
		newCue.qOrder = self.wsCues[newCue.uniqueID].qOrder
		newCue.isSelected = self.wsCues[newCue.uniqueID].isSelected
	}

	if (newCue.isRunning || newCue.isPaused) {
		if (isExistingQ) {
			if (0 == (newCue.startedAt = self.wsCues[newCue.uniqueID].startedAt)) {
				newCue.startedAt = Date.now()
			}
		} else {
			newCue.startedAt = Date.now()
			//i.debug("--------Cue " + newCue.qNumber + "@" + newCue.startedAt);
		}
	} else {
		newCue.startedAt = 0
	}
}

export default Cue
