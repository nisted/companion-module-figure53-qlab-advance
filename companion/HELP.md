# Help for the QLab Rebel module

## QLab Rebel: several QLabs, one connection

This is the QLab Rebel: the official Figure 53 QLab module with a few extras, the big one being that **one connection talks to as many QLab Macs as you like**. A main and a backup, a third for luck, side screens on their own Mac: all from the same buttons.

QLab Rebel is part of a little crew of Companion modules: some brand new, some old favourites given a good tweak. Want to know who else is in the crew, or grab the freshest version of each one? It's all here: https://github.com/nisted/companion-modules

### Machines

Each QLab Mac is a **machine**. Set how many on the connection page (**Number of QLab machines**, default 3). Raise it, press **Save**, then close and reopen the connection page to see the new machines.

Every machine has two names:

- a **fixed name**: F53QL1, F53QL2, F53QL3... (Figure 53 QLab). It never changes. Buttons, groups and variables use it, so renaming a machine breaks nothing.
- a **name of your own**: Main, Backup, Side screens. It shows in the Target dropdowns, the log and the status, never in variable names.

Each machine's variables start with its fixed name: `$(qlab:f53ql2_r_name)` is the running cue's name on F53QL2.

For each machine: name, the QLab computer (picked from the network list on machines 1 to 8, or typed in), port, OSC passcode, workspace, cue list and **Delay time (ms)**. **Workspace and cue list** can be the machine's own, or **Duplicate machine X**: it then always uses machine X's workspace and cue list, and follows X whenever X changes.

**Use TCP?**, **Use Tenths?** and **Expose cue name variables?** are set once under *Settings for every machine*. Tick **Own TCP / Tenths / Expose settings** on a machine to give it its own.

### Groups and targets

A **group** is a list of machines in priority order, typed as slot numbers: `1, 2` means F53QL1 first, F53QL2 next. Set how many groups with **Number of groups** (default 1, called Show, holding `1, 2`). There's always a built-in group **All**: every machine, in slot order.

Every action and feedback has a **Target**: the default group (set on the connection page, starts as All), All, a group, or one machine. As an expression it can be a group name, a machine's own name or its fixed name.

When a button fires a group:

1. the **top connected machine** fires straight away;
2. every other connected machine fires after its **delay** (the machine's own from the connection page, or the action's **Delay time (ms)** override);
3. if the top machine is offline, the next connected one **steps up** and fires straight away, and the delays count from it.

**Feedbacks and the main variables** (the ones without a prefix, e.g. `$(qlab:r_name)`) follow the top connected machine: feedbacks of their Target, the main variables of the default group. `$(qlab:follow)` says which machine that is.

Delays are in milliseconds, like everywhere else in Companion: pick 1000 to 10000 from the list or type any number, 0 or more, no upper limit. Text or negative numbers are logged and ignored.

With UDP a machine can't tell whether QLab is there, so it always counts as connected and never steps down.

### Buttons from the official QLab module

They keep working. Their Target shows *Old button: as the connection page says*: by default they go to **machine 1 (F53QL1)** only, as before. Change **Buttons from the official module go to** to *The default group* to send them to the group instead. The official module's settings move to machine 1 when you update.

### Machine status

- `$(qlab:f53ql1_status)`: Not set up, Offline, Connected, or Top of (the groups it's top of).
- `$(qlab:g1_top)`, `$(qlab:all_top)`: the fixed name of the top connected machine of each group (`_top_name` for its own name).
- Feedback **Machine status**: connected, offline, or top of a group. There's a preset per machine in *Machines*.

### Copying cues between machines

**Copy cues between machines** copies from any machine to any other (QLab 5, TCP, and the target's passcode needs **Edit** access).

- **Mode**: *Update differences* (default) changes only what differs and adds missing cues; *Rebuild* deletes the target's cues in scope and makes them again.
- **Scope**: whole workspace (default), one cue list, or the cues selected on the source.
- **Cues running on the target**: skip them (default, set on the connection page), refuse to copy while anything runs, or copy anyway. Each button can override it.
- **Every copy needs a second press.** The first press shows the prompt (e.g. *Copy, skipping running cues?*) on the button and in `$(qlab:copy_prompt)`; press again within the **confirm time** (connection page, default 5 seconds). Otherwise the prompt goes away and nothing is copied. Feedbacks *Copy waiting for the second press* and *Copy in progress* light the button.

What copies: names, numbers, notes, colours, flags, arming, continue modes, waits, files, levels (main and outputs), patches and the settings of audio, mic, video, camera, text, light, fade, network, MIDI, MIDI file, timecode, group, devamp and the target-type cues. Cues that point at other cues point at the copies. A Script cue's script can't be written over OSC, so it has to be pasted by hand (the log says which). Media files must be at the same place on the target Mac, and patches must exist there with the same IDs.

### Patches

- Variables `s_patch`, `n_patch`, `r_patch`: the audio output patch of the selected, playhead and running cue. `s_vpatch`, `n_vpatch`, `r_vpatch`: their video patch (the stage the cue is patched to; needs a QLab video licence). Per cue: `q_{num}_patch`, `q_{num}_vpatch`.
- Feedbacks **Cue Audio Output Patch Matches** and **Cue Video Patch Matches**: pick the patch from the list QLab reports, and the cue (Selected by default, or Running, Playhead, a cue number or ID). **Match by** ID (default, survives renaming the patch) or name (set on the connection page, overridable per button).
- A group shows the patch its cues share, or *Multiple*.
- Presets *Selected cue audio patch* and *Selected cue video patch* in *Patches*.
- QLab doesn't announce changes to its patch list, so the module reads it on connecting, whenever the workspace changes and every 5 seconds.

### Also new

- **Second colour**: QLab 5 cues with *use second colour* switch to it once they start; the colour feedbacks follow (connection page **Show second colour**, overridable per feedback).
- Per cue: `q_{num}_remaining`, `q_{num}_total`, `q_{num}_prewait_elapsed`, `q_{num}_prewait_left`, `q_{num}_postwait_elapsed`, `q_{num}_postwait_left` (and the `id_{ID}_` versions).
- **Send custom OSC command** takes several arguments on one line: `"RGBW1.intensity" 10` sends a string and an integer. Quoted text is a string, whole numbers integers, decimals floats.
- **Playlist control**: next, previous, jump to a cue, loop, shuffle, crossfade on/off/toggle and crossfade time, for the running, playhead, selected or a given Playlist Group cue. `r_pl_current` / `n_pl_current` (and `_name`): the current cue of the running and playhead playlists.
- **Next Cue / Previous Cue** can move the selection instead of the playhead (*Move*). If the workspace locks the selection to the playhead, both move.
- **Adjust Audio Level** and the level variables (from upstream PR #223 by Kvesten) and Bonjour discovery (from PR #221 by robertskiba) are in.
- **Set connection settings** changes any connection setting from a button, a trigger or a variable. Anything it sets shows on the connection page with a **Change back** tick.

---

## About the official module

What does QLab do?
QLab makes it simple to create intricate designs of light, sound, and video for live performance.
When you are done designing, switch to “show mode” and run your show just by pressing “GO”.

The software is available at [QLab.app](http://qlab.app). You can try QLab for 2 channel audio and 1 screen video without needing a license.

Due to the nature and volume of information feedback and variables are only available in TCP mode.
This may cause a noticible increase in network traffic.

This is being updated and maintained for QLab5.
QLab 4.7 compatibility is checked and will be continued when possible.
While QLab3 is detected, some features may not work.

## **Notice!**

QLab versions 5.2 and onward will require version `2.1.0` or newer of this module!
See below for OSC passcode warnings.

---

Contributions for development and maintenance of this open source module are always welcome
<https://github.com/sponsors/istnv>

---

## Configuration

In the Rebel these are set for each machine (see *Machines* above); Use TCP, Use Tenths and Expose cue name variables are set once for every machine unless a machine has its own.

| Setting                        | Description                                                                                                                                                                                                                                                                             |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **QLab Computer**              | Select a QLab computer discovered on the network via Bonjour. Choose _Manual_ to enter Host/IP and Port yourself (e.g. if Bonjour is blocked on your network).                                                                                                                         |
| **Target Host/IP**             | Enter the hostname or IP address of the QLab computer. You can enter 127.0.0.1 if Companion is running on the same computer.                                                                                                                                                            |
| **Target Port**                | Enter the port number where QLab is listening for OSC messages. This defaults to 53000. Has no effect on QLab4 (or QLab3)                                                                                                                                                               |
| **Use TCP?**                   | Check to enable TCP mode. This is required for variables and feedback.                                                                                                                                                                                                                  |
| **Use Tenths?**                | If checked, the variable _r_left_ will display 0.1 seconds when less than 5 seconds. If unchecked, the time left will be adjusted by 1 second for a more accurate count-down.                                                                                                           |
| **Expose Cue Name Variables?** | The cue name variables for all cue numbers and IDs are not normally visible in the list of variables window. Enabling this will show them which could clutter the list with hundreds of variables.                                                                                      |
| **OSC Passcode**               | Enter a passcode if needed for the QLab workspace. QLab 5 requires a passcode to work reliably from Companion.                                                                                                                                                                          |
| **Workspace**                  | Dropdown selection to select a specific Workspace. You can enter 'default' or leave blank to control front-most workspace (if more than one is open) in QLab4. QLab5 commands go to all open workspaces. You can change the IP Control Port too allow multiple workspaces open at once. |
| **Specific Cue List**          | Dropdown selection to limit control to a specific cuelist.                                                                                                                                                                                                                              |

## Actions

| Action                        | Description                                                                                                                                                                                                                                              |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Go**                        | Tell the current cue list of the given workspace to GO.                                                                                                                                                                                                  |
| **Stop**                      | Stop playback but allow effects to continue rendering. e.g., playback stops, but reverbs decay naturally.                                                                                                                                                |
| **Panic**                     | Tell the workspace to panic. A panic is a brief gradual fade out leading into a hard stop. A double panic will trigger an immediate hard stop.                                                                                                           |
| **Panic In Time**             | Tell the workspace to panic over time specified.                                                                                                                                                                                                         |
| **Reset**                     | Reset the workspace. Resetting stops all cues, returns the playhead to the top of the current cue list, and restores any temporary changes made to cues (such as retargeting via a Target cue or adjustments using a "live" OSC method.)                 |
| **Next**                      | Move the selection to the next cue (or cue sequence)                                                                                                                                                                                                     |
| **Previous**                  | Move the selection to the previous cue (or cue sequence)                                                                                                                                                                                                 |
| **Pause**                     | Pause all currently running cues in the workspace.                                                                                                                                                                                                       |
| **Resume**                    | Un-pause all paused cues in the workspace.                                                                                                                                                                                                               |
| **Preview**                   | Preview the selected cue without moving the Playhead.                                                                                                                                                                                                    |
| **Audition GO**               | 'Audition' the current cue QLab5 Only                                                                                                                                                                                                                    |
| **Audition Preview**          | 'Audition' Preview the selected cue without moving the Playhead. QLab5 Only                                                                                                                                                                              |
| **Toggle Pause**              | Pause/Unpause selected cue                                                                                                                                                                                                                               |
| **Pause Toggle (Cue/ID)**     | Toggle pause mode for the selected cue. Unlike the built-in `togglePause` command, this one uses the state of the current cue                                                                                                                            |
| **GoTo (Cue/ID)**             | Move the playhead to (Cue/ID). Does not start the cue.                                                                                                                                                                                                   |
| **Select (Cue/ID)**           | Select (Cue/ID).                                                                                                                                                                                                                                         |
| **Start (Cue/ID)**            | Start (Cue/ID). Does not move the playhead. If the specified cue is playing, this command has no effect.                                                                                                                                                 |
| **Stop (Cue/ID)**             | Stops (Cue/ID) if Playing. Does not move the playhead.                                                                                                                                                                                                   |
| **Panic (Cue/ID)**            | Panic (Cue/ID) if Playing. Does not move the playhead.                                                                                                                                                                                                   |
| **Panic (Cue/ID) In Time**    | Panic (Cue/ID) over time specified if Playing. Does not move the playhead.                                                                                                                                                                               |
| **Show Mode**                 | Enable for Show Mode, Disable for Edit Mode.                                                                                                                                                                                                             |
| **Audition Window**           | Show or Hide the Audition Window.                                                                                                                                                                                                                        |
| **Override Window**           | Show or Hide the Override Controls Window.                                                                                                                                                                                                               |
| **Master Override**           | Toggle or Set Master overrides. Enabling an override will open/show the Override Control window <br/><ul><li> QLab 4 and 5: Midi, MSC, SysEx, Timecode </li><li> QLab 4 only: OSC, Art-Net </li><li> QLab 5 only: Dmx, External/Local Network </li></ul> |
| **Set Minimum Go**            | Sets the time for double-GO protection                                                                                                                                                                                                                   |
| **Increase Prewait**          | Increases the prewait time by given time for the selected cue.                                                                                                                                                                                           |
| **Decrease Prewait**          | Decreases the prewait time by given time for the selected cue.                                                                                                                                                                                           |
| **Increase postwait**         | Increases the postwait time by given time for the selected cue.                                                                                                                                                                                          |
| **Decrease postwait**         | Decreases the postwait time by given time for the selected cue.                                                                                                                                                                                          |
| **Increase duration**         | Increases the duration time by given time for the selected cue.                                                                                                                                                                                          |
| **Decrease duration**         | Decreases the duration time by given time for the selected cue.                                                                                                                                                                                          |
| **Increase Start Time**       | Increases the Start Time by given time for the selected cue.                                                                                                                                                                                             |
| **Decrease Start Time**       | Decreases the Start Time by given time for the selected cue.                                                                                                                                                                                             |
| **Increase End Time**         | Increases the End Time by given time for the selected cue.                                                                                                                                                                                               |
| **Decrease End Time**         | Decreases the End Time by given time for the selected cue.                                                                                                                                                                                               |
| **Adjust Audio Level**        | Set, increase, or decrease the Main level or Output channel level(s) of an Audio, Mic, Video, or Fade cue. Target the Selected, Playhead, Running, Cue Number, or Cue ID cue. Output channels are a list such as `1,2,5-8`. In Set mode, `-inf` silences the level. By default the saved cue level is changed, as with the faders in the Inspector, which also applies to a playing cue; this needs Edit access. **Live** changes only the live level of a playing cue: the cue is not modified, and the level returns to its saved value when the cue starts again or on Reset; this needs only Control access. |
| **Set/Unset Infinite Loop**   | Set / Unset the Infinite Loop property of the selected cue.                                                                                                                                                                                              |
| **Set/Unset Hold last frame** | Set / Unset the Hold last frame property of the selected cue.                                                                                                                                                                                            |
| **Set/Unset Arm**             | Set / Unset the Arm property of the selected cue.                                                                                                                                                                                                        |
| **Set/Unset Flag**            | Set / Unset the Flagged property of the selected cue.                                                                                                                                                                                                    |
| **Set/Unset Autoload**        | Set / Unset the Autoload property of the selected cue.                                                                                                                                                                                                   |
| **Set Continue Mode**         | Sets the continue mode of the selected cue.                                                                                                                                                                                                              |
| **Set Cue Color**             | Sets the color of the selected cue.                                                                                                                                                                                                                      |
| **Custom OSC Command**        | Send a custom OSC command to QLab. Useful for commands not yet implemented.<br/>If you use this, consider submitting a feature request to have the command added as a built-in action                                                                    |
| **Copy Unique Cue ID**        | Copies the Unique ID of the cue at the Playhead to actions and feedbacks.                                                                                                                                                                                |

The next action or feedback inserted will have the Unique ID already filled in.

There are presets included for most of these actions.\
Show Mode, Audition Window, Arm, Flag, and Autoload actions also have a Toggle option to invert the current setting of the cue.\
For additional actions please raise a feature request at [github](https://github.com/bitfocus/companion-module-qlab-advance/issues)

## New Action Format

Some commands have been updated to a consolidated/scoped mode. Instead of three different 'stop' commands (global/cue number/cue id) the new commands have an option to choose where to apply the command. More commands will be added when time permits.

Commands implemented:
**Go**, , **Start**, **Stop**, **Arm**

## Variables available (TCP mode only)

| Variable                              | Description                                                                                                      |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| **$(INSTANCENAME:q_ver)**             | Version of QLab attached                                                                                         |
| **$(INSTANCENSME:ws_id)**             | Unique ID of the Default (first) workspace (May not be the 'frontmost' in QLab)                                  |
| **$(INSTANCENAME:n_id)**              | UniqueID of the current Playhead Cue                                                                             |
| **$(INSTANCENAME:n_name)**            | Name of the current Playhead Cue or [none]                                                                       |
| **$(INSTANCENAME:n_num)**             | Number of the current Playhead Cue                                                                               |
| **$(INSTANCENAME:n_type)**            | Cue Type of the current Playhead Cue                                                                             |
| **$(INSTANCENAME:n_cont)**            | Continue mode of the Playhead Cue: <ul><li>`NoC`: No continue</li><li>`Con`: Continue</li><li>`Fol`: Follow</li> |
| **$(INSTANCENAME:n_notes)**           | First 20 characters of the Note on the Playhead Cue                                                              |
| **$(INSTANCENAME:n_stat)**            | Playhead Cue Status: "✕" if broken, "⏽" if loaded, "⏵" if running, "⏸" if paused, otherwise "·"                  |
|                                       | QLab5 adds a status for Auditioning "❲⏵❳"                                                                        |
| **$(INSTANCENAME:r_id)**              | UniqueID of the current Running Cue                                                                              |
| **$(INSTANCENAME:r_name)**            | Name of the current Running Cue or [none]                                                                        |
| **$(INSTANCENAME:r_num)**             | Number of the current Running Cue                                                                                |
| **$(INSTANCENAME:r_notes)**           | Note on the running cue                                                                                          |
| **$(INSTANCENAME:r_stat)**            | Running Cue Status: "✕" if broken, "⏽" if loaded, "⏵" if running, "⏸" if paused, otherwise "·"                   |
|                                       | QLab5 adds a status for Auditioning "❲⏵❳"                                                                        |
| **$(INSTANCENAME:r_hhmmss)**          | Remaining time for Running Cue as "HH:MM:SS"                                                                     |
| **$(INSTANCENAME:r_hh)**              | Hours left for Running Cue                                                                                       |
| **$(INSTANCENAME:r_mm)**              | Minutes left for Running Cue                                                                                     |
| **$(INSTANCENAME:r_ss)**              | Seconds left for Running Cue                                                                                     |
| **$(INSTANCENAME:r_left)**            | Shortest display time left for Running Cue. Shows .1 increments if tenths option set.                            |
| **$(INSTANCENAME:r_secs)**            | Seconds left for Running Cue. Can be manipuated with Companion functions                                         |
| **$(INSTANCENAME:e_secs)**            | Seconds elapsed for Running Cue. Can be manipuated with Companion functions                                      |
| **$(INSTANCENAME:e_total)**           | Total run time (seconds) for Running Cue. Can be manipuated with Companion functions                             |
| **$(INSTANCENAME:s_count)**           | Number of cues currently selected                                                                                |
| **$(INSTANCENAME:s_id)**              | Unique ID of the selected cue (or the first ID if more than one cue is selected)                                 |
| **$(INSTANCENAME:s_ids)**             | List of Unique IDs of all cues selected, separated by ':'                                                        |
| **$(INSTANCENAME:s_lvl_main)**        | Main level (dB) of the selected cue (first only). `None` if no cue is selected or it has no audio levels       |
| **$(INSTANCENAME:s\_lvl\_{n})**         | Level (dB) of output channel {n} of the selected cue (first only), for example `s_lvl_1`                         |
| **$(INSTANCENAME:n_lvl_main)**        | Main level (dB) of the Playhead cue. `None` if there is no Playhead cue or it has no audio levels                |
| **$(INSTANCENAME:n\_lvl\_{n})**         | Level (dB) of output channel {n} of the Playhead cue, for example `n_lvl_1`                                      |
| **$(INSTANCENAME:c_color)**           | Current cue Color as HEX RRGGBB                                                                                  |
| **$(INSTANCENAME:min_go)**            | Current value of double-go protection (in seconds)                                                               |
| **$(INSTANCENAME:q\_{num}\_name)**    | Name of cue number {num}. See below for certain restrictions.                                                    |
| **$(INSTANCENAME:id\_{ID}\_name)**    | Name of cue ID {ID}. See below for certain restrictions.                                                         |
| **$(INSTANCENAME:q\_{num}\_elapsed)** | Elapsed time in seconds cue number {num}. See below for certain restrictions.                                    |
| **$(INSTANCENAME:id\_{ID}\_elapsed)** | Elapsed time in seconds of cue ID {ID}. See below for certain restrictions.                                      |
| **$(INSTANCENAME:q\_{num}\_id)**      | Unique ID of cue number {num}. See below for certain restrictions.                                               |
| **$(INSTANCENAME:id\_{ID}\_num)**     | Cue number cue ID {ID}. May be blank. See below for certain restrictions.                                        |

To use these, replace INSTANCENAME with the name of your module instance which starts as `qlabfb` unless you change it.

In the Rebel, each of these also exists for each machine with its fixed name in front: `$(INSTANCENAME:f53ql2_n_name)`. Without a prefix they follow the top connected machine of the default group.

## Feedback available (TCP mode only)

| Feedback                             | Description                                                                                    |
| ------------------------------------ | ---------------------------------------------------------------------------------------------- |
| **Playhead Cue Color as Background** | Sets the button backgound to QLab color of the current playhead cue                            |
| **Running Cue Color as Background**  | Sets the button background to QLab color of the currently running cue                          |
| **Cue Number Color as Background**   | Sets the button background to QLab color of a specified cue                                    |
| **Colors for GO status**             | Set the button color for the GO button state: active or disabled via the double-go timer       |
| **Indicate Workspace Mode**          | Set the button to indicate the QLab workspace mode: Audition (window on), Show Mode, Edit Mode |
| **Indicate Audition Monitors Open**  | Set the button to indicate ALL Audition monitors are Open                                      |
| **Indicate Override Window On**      | Set the button to indicate Override Window is Visible                                          |
| **Indicate Master Override**         | Set the button to indicate if the selected Override is Active (Turned off)                     |
| **Show if ANY cue is runing**        | Set the button to show when any cue is running                                                 |
| **Show Cue # is Running**            | Set the button to show when a specific cue is running                                          |
| **Show Cue ID is Running**           | Set the button to show when a specific cue ID is running                                       |
| **Show Cue is Armed**                | Set the button to show when a specific cue is Armed                                            |
| **Show Cue is Flagged**              | Set the button to show when a specific cue is Flagged                                          |
| **Show Cue is Selected**             | Set the button to show when a specific cue is Selected                                         |

## OSC

This module connects to QLab on port 53000 by default.

From QLab preferences OSC controls tab make sure you have the "Use OSC controls" checkbox ticked.
![QLab](images/qlab.jpg?raw=true 'QLab')

QLab 5 configuration is under the **Network / OSC Access** page on the Workspace Settings window.
![QLab5](images/QLab5.jpg?raw=true 'QLab5')

### **Note**

QLab 5 creates new workspaces with a random OSC passcode which changes the module startup procedure. As a security measure, QLab will ignore any commands if an incorrect passcode is sent too many times in a row. This module has been designed to be robust and automatically recover from most network errors. To prevent QLab from locking out, this restart/retry function will stop when detecting an incorrect passcode. You will need to enter and save the correct passcode to restart the module.

### Running cue examples

QLab can run many cues at the same time while Stream Deck has a limited number of buttons visible at once. So which _one_ cue is the most useful to show on a button? This module looks for the most recently run (GO) cue and favors _run all at once_ Group cues over other types of cues.

- Using a video show... 5 slide cues overlap to build a final image. After 5 'GO's all 5 cues are 'Running' resulting in a 5 picture overlay. The last 'GO' cue in the sequence will be the 'Running' cue.
- Now add 2 more screens with more images. Each transition (1 image for each screen) is now placed in a _run all_ Group cue for list management. After the 5 group cues are run, QLab will show 20 cues active, 5 slides for each screen plus the 5 group cues. The last 'GO' **Group** cue will be the 'Running' cue.
- If the last 'GO' Group cue is _enter then run each_, the most recent 'GO' cue in the group will be the 'Running' cue.

### Audio level variables

The level variables show the saved level of the cue, as in the Inspector, or the live level while the cue is playing, which is what is currently heard (QLab 5).
Levels are read when the selected or playhead cue changes, when QLab reports a change to the cue
(e.g. editing the level in the Inspector), and right after an **Adjust Audio Level** action.
QLab does not report level changes made by OSC from other programs, or by Fade cues during playback,
so the levels of these cues are also checked once per second. Cues without audio levels are not checked.

### Cue Numbers / IDs

QLab allows almost any characters in a Cue Number. Some characters don't play well with OSC or Companion. Using '$', '(', or ')' in your Cue Number won't work if you want to use the `q_{num}_name` variable or the `q_bg` feedback.\
Transport actions, variables, and feedbacks have an ID version that uses the QLab Unique Cue ID as the target instead of the Cue Number. QLab does not show this internal ID so there is a special action **Copy Unique Cue ID** that will temporarily insert the ID of the playhead/selected cue into the ID style actions. \
The examples and descriptions use {num} as a place marker for the Cue or ID to use.\
Do not enter the braces {}: To refer to Cue #10 you would enter `q_10_name`.
