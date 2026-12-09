QLab Rebel: the official Figure 53 QLab module (2.17.2), plus the Rebel additions. Pre-release, not yet tried on a real QLab.

New in 3.0.0-rebel.1

- **Several QLab Macs in one connection** (default 3, as many as you like). Each machine has a fixed name (F53QL1, F53QL2...) used by buttons and variables, and a name of your own (Main, Backup...) shown everywhere else.
- **Groups** with a priority order, and a **Target** on every action and feedback. The top connected machine fires straight away, the others after their delay; if the top one is offline the next connected one steps up with no delay.
- **Delay time (ms)** per machine, overridable per action: 0 or more, no upper limit.
- **Feedbacks and main variables** follow the top connected machine; every machine also has its own copy of every variable plus a status variable.
- **Duplicate machine X**: a machine can keep following another's workspace and cue list.
- **Copy cues between machines**: Update differences or Rebuild; whole workspace, one cue list or the selected cues; skip, refuse or copy running cues; every copy needs a second press.
- **Audio and video patch** variables, feedbacks (pick the patch from QLab's list, match by ID or name) and presets; groups show the patch their cues share, or Multiple.
- **Second colour** (#238), per-cue remaining and total time (#235), pre and post wait elapsed and remaining (#211), several OSC arguments (#201), Playlist control (#183), Next/Previous can move the selection (#176).
- From upstream pull requests: **Adjust Audio Level** (#223 by Kvesten), **Bonjour discovery** on the first 8 machines (#221 by robertskiba), the audio patch work (#212 by paskateknikko).
- **Set connection settings** action with Change back, tooltips on every field, and the official module's buttons carry over (they go to machine 1 unless you say otherwise).
- Built on @companion-module/base 2.x (Companion 4.3 and later).
