# What changed, and why you might care

The story of repath from the user's side, newest first. Each entry says what
you can do now that you could not before, or what stopped going wrong, and
points at the pull request that did it. The technical account — what was wrong
underneath, how it was measured, what the tests check — lives in those pull
requests; this file is the tour.

Before 30 August 2026 the project had no pull requests, only commits, so the
early entries point at those instead.

---

## 28 November 2026 — Take the drawing out as an SVG

**File → Export as SVG** writes the schematic as a file that opens as a picture
and reads as text: every part, wire, designator and value in it by name. The
shapes are the ones the editor draws with, so the file and the screen agree, and
it is vector — a print or a rasteriser gets the drawing at any size.

That is the point of it beyond printing. A screenshot needs something that can
see; a drawing in plain text can be read, diffed, and checked against a netlist
by anything that can read a file.

[#114](https://github.com/Agustin-Delgado/repath/pull/114)

---

## 28 November 2026 — Flip a part over

**H flips the selection left to right, and Shift+H top to bottom**, from the
drawing or the command palette. Turning a symbol reaches four of the eight ways
it can face; the other four are reflections — an LED hung under a rail, a diode
that reads better flipped than turned, the right-hand side of a symmetric
arrangement.

**A flip changes the drawing, never the circuit.** The selection reflects about
its own centre, wires and all, so what comes out is what was on screen seen in a
mirror and every wire stays on the pin it was on. Where the reflection would
rewire something — a transistor's collector and emitter trading nets, a diode's
ends swapping — the flip is undone with a notice rather than kept. A resistor, a
capacitor, an inductor, a fuse or a lamp has the same metal at both ends and
flips freely, and so does any selection taken as one figure with its wires.

Saved files and links carry the flip, and an older build refuses a file that has
one rather than quietly dropping it. A single wired transistor is the one part
that cannot be flipped on its own yet; that limitation is in `BACKLOG.md`.

[#113](https://github.com/Agustin-Delgado/repath/pull/113)

---

## 21 November 2026 — Shorter, plainer interface text

**Every label, hint, toast and error now says what you need and stops.** Text
that repeated what the screen already showed is gone; what is left keeps the
units, limits, pin maps and file formats, uses one word for one thing (a part,
the circuit, a program), and errors still name the part and the reason.

[#108](https://github.com/Agustin-Delgado/repath/pull/108)

---

## 21 November 2026 — A run you can operate but not rearrange, and a knob for the pot

**While a circuit runs, the drawing holds still.** A drag no longer moves a
part, the palette greys out, and a note at the foot of the drawing reads
"Running. Stop to edit." What still works is what you would touch on a
powered bench: throw a switch, hold a button, turn a knob, set a value the
running circuit takes in place, add a probe, pan, zoom and select a part to
read it. Stop gives the drawing back.

**A potentiometer turns with a knob.** In the inspector, drag it, scroll it,
use the arrow keys, or double-click it to type a percentage. It shows the
resistance on each side of the wiper. During a run, drag or scroll the pot
on the drawing itself and the circuit follows. The symbol draws the wiper
where it is set. A variable capacitor turns the same way.

[#107](https://github.com/Agustin-Delgado/repath/pull/107)

---

## 21 November 2026 — A run stays smooth however often you press a button

**Pressing a button again and again during a run no longer makes it lag.**
On the Arduino Uno blink example, every press of the button made each later
frame a little slower, until after a hundred or so frames took three times as
long and the drawing stuttered, and it stayed that way after you stopped
pressing. A run now keeps a steady frame rate through hundreds of presses,
with no pauses. On a machine too busy to keep up, the run goes slightly slower
than real time instead of freezing. The inspector says how many times a part
was operated and lists only the last few, rather than every one. And the
drawing no longer goes blank while you resize the window or drag a panel's
edge.

[#109](https://github.com/Agustin-Delgado/repath/pull/109)

---

## 21 November 2026 — Every control on the same component library

**The buttons, boxes, tabs and folding headings are now all
`@human-kit/ui`, at its first stable line, 1.5.3.** Nothing should look
different. What changes is underfoot: the Parts and Examples tabs are
one stop for Tab, with the arrow keys between them; the shelf headings and
*More settings* say which panel they fold; the search boxes' cross is no
longer a stop of its own, since Escape already empties the box; the
*Symbols* heading in the phone menu names its group for a screen reader; and
closing the Ctrl+K palette with Escape puts the focus back where it was,
rather than at the top of the page.

[#106](https://github.com/Agustin-Delgado/repath/pull/106)

---

## 21 November 2026 — Large circuits run in a fraction of the time

**A circuit of hundreds of parts no longer slows to a crawl.** The engine used
to solve every step as if each node in the drawing were wired to every other
one, so doubling a circuit made each step up to eight times slower. It now
works only with the connections that are actually there, and works out the
order to take them in once per circuit rather than once per step. A ladder of
a thousand resistors and capacitors runs about five times faster, a mesh of
1700 parts eight times, a board of 48 counters lighting LEDs six times, a
chain of 80 transistor stages five times; an AC sweep of that ladder went from
nearly a second to twenty milliseconds. Circuits the size of the examples run
as before, and the answers agree with the old ones to the last figure any plot
shows. A failed solve still names the node and the parts to blame, however
large the circuit around them.

[#103](https://github.com/Agustin-Delgado/repath/pull/103)

---

## 21 November 2026 — Current-controlled sources

**A vendor op-amp model that needs `F` and `H` now builds.** A `.subckt` can
use SPICE's current-controlled current source (`F`) and current-controlled
voltage source (`H`), each reading the current through a voltage source of the
same definition, as SPICE scopes it, in any case and across continuation
lines. Those are what the classic macromodels hang their gain stage and their
output current limit on: a 741 in the structure vendor libraries were built
on imports whole, amplifies by the gain its feedback sets, stops short of its
rails and holds a shorted output to the 40 mA its limiter sets. A line reading
a source the definition does not have, or one written as a polynomial, is
named rather than built.

**Both are parts on the drawing too**, under *Sources*: a diamond with an
arrow for the current, with plus and minus for the voltage. Pick which voltage
source or battery it follows in the inspector, and set its gain or its
transresistance; the drawing prints it as `2 × I(V1)`. The current is read as
SPICE reads it, into the source's + terminal, so a 0 V source in a branch is
an ammeter, and a part that is not a source is refused with that advice. The
choice follows a rename, a copy pasted with its source reads the copy, and
inside a block each copy reads its own.

[#101](https://github.com/Agustin-Delgado/repath/pull/101)

---

## 21 November 2026 — A trigger, and the spectrum of a trace

**A repeating waveform holds still.** The scope has a trigger, beside the
traces under *Trigger*. Auto holds the screen on each rising (or falling) edge
of the trace you pick and rolls as before when there has been none for a
screen; Normal shows only what a trigger caught and keeps the last one; Single
catches one and stops the run, and *arm* waits for the next. The level sits
halfway between the trace's extremes until you type one, and the hysteresis —
how far back past the level the trace has to go before it can fire again, so
noise on a slow edge fires once — is 2% of its swing until you type that. A
holdoff ignores everything for a while after each trigger, which is how a
burst is caught on its first pulse every time, and *pre* says how much of the
screen comes before the trigger. Where it fired is marked at the top of the
plot, and the level on its right edge.

**And the spectrum of a trace, without leaving the app.** *fft* opens it under
the scope: the screen, a whole number of periods, or everything in memory, as
peak volts or dBV, so a 1 V sine reads 1 V and 0 dBV, through a rectangular,
Hann, Blackman-Harris or flat-top window. The strongest tones are marked and
listed with their frequency and level, and the THD of the strongest is given,
counting to the 10th harmonic — or, if the span is too short for its harmonics
to be told apart through that window, how many periods it needs. The DC level
is given on its own rather than spread over the lowest bins. A bar along the
foot of the scope shows the stretch being transformed. Both are kept with the
circuit, in files, links and drafts; a circuit that never used them saves no
differently.

[#99](https://github.com/Agustin-Delgado/repath/pull/99)

---

## 21 November 2026 — One look, everywhere

**The whole app now follows a single design system.** Text comes in four
sizes instead of nine, the smallest a little larger than before, and the dim
grey used for hints and labels is now readable on every surface it sits on,
buttons and highlighted rows included. Buttons, menus, the command palette and
toasts share one set of corners, shadows and a focus ring you can see from
across the room; fields light up while you type in them, and a click gives a
little under the pointer. Wiring warnings are amber rather than the selection's
yellow, so a warning no longer looks like something you selected. Probes get
a new set of eight colours, picked so that every pair stays distinct for
readers with any of the three common kinds of colour blindness, and none of
them is the selection yellow any more. The Bode plot's finer gridlines are
fainter instead of darker, and at exactly 900 px wide the header and the phone
controls now agree on which layout they are in.

[#100](https://github.com/Agustin-Delgado/repath/pull/100)

---

## 21 November 2026 — Every change is now tried in a real browser

**Before anything is published, a browser opens the site and uses it.** Every
example is opened and run, and has to put traces on the scope without an
error. Parts are placed from the palette and from Ctrl+K, wired, edited,
renamed, deleted, copied, undone and boxed into a block that is opened by
double-clicking it. Run, Stop, Resume and Reset are pressed; a probe dropped on
a wire has to show up on the scope, and turning a resistor while the circuit
runs has to move the reading. A share link is opened in a second tab and has to
hold the same circuit; so does a saved file opened again. And the page is
checked at three widths for anything spilling off the side. The three bugs that
were found by hand this way before — the live overlay going dark, a double
click that never registered, a probe that stopped the whole circuit compiling —
each have a check of their own now.

**At exactly 900 pixels wide the toolbar and the panels agree.** The panels
turned into drawers at 900 px while the toolbar still showed its wide layout,
so a window that size had a phone's bottom bar, no *More* menu, and the full
toolbar crammed above it. All of them now count 900 px itself as narrow, and
the browser checks hold the line there: narrow at 900, wide at 901.

[#102](https://github.com/Agustin-Delgado/repath/pull/102)

---

## 21 November 2026 — repath gets a face

**repath has a logo: a lowercase r whose arm is a step response**, rising,
overshooting, ringing and settling, in a stroke that runs from blue to green.
It sits beside the name in the header, in the browser tab, on the home screen
when you add repath to a phone, and on the card a link to repath unfolds into
when you paste it in a chat or a post — which until now showed no picture and
no description at all. The whole kit, with the rules for using it and the
scripts that draw every file, is in the repository under `brand/`.

[#104](https://github.com/Agustin-Delgado/repath/pull/104)

---

## 21 November 2026 — A DC sweep, for I-V curves

**Run can now sweep a source instead of running in time.** Pick *DC sweep* as
the analysis, choose which voltage source, current source, battery or supply
to turn (the first one drawn, unless you say otherwise), and give it a start,
a stop and a step. Run solves the circuit at every value and plots what each
probed net sits at, and what each part you tick under *Currents* carries,
against the swept value, volts above amperes. That is how an I-V curve is
drawn: the new *Diode I-V curve* example walks a diode from 0 to 1.2 V and
shows the current doing almost nothing, then everything. A step of the wrong
sign, a step of zero, or more than 5000 points is refused with the reason,
before anything is solved. The sweep is kept with the circuit, in files, links
and drafts; a circuit that never used it saves no differently.

[#98](https://github.com/Agustin-Delgado/repath/pull/98)

---

## 21 November 2026 — Serial on the chip's own baud clock

**A byte goes out when the chip's baud clock says, not the instant it is
written.** The ATmega328P's serial port runs off a baud-rate generator that
ticks all the time, whether or not anything is being sent. A byte written to
an idle port used to go out at once; now its start bit waits for the next edge
of that clock, up to one bit later, as on the chip. Received bytes are sampled
on the same clock's ticks, so where an incoming start bit falls between two
ticks now shifts its samples the way it does on a real board. Bytes sent back
to back still follow each other with no gap.

[#94](https://github.com/Agustin-Delgado/repath/pull/94)

---

## 21 November 2026 — A step that turns out too long is taken again

**A 555 blinks at the same rate every cycle.** Its capacitor now turns round
within a millivolt of a third and two thirds of the supply, every time. Before,
each comparator trip was crossed in one long step, so the capacitor overshot by
up to 36 mV, and no two periods came out the same length. The same goes for
anything that switches without a source edge or a logic edge to announce it:
a comparator, a transistor coming out of cutoff, a diode starting to conduct.
The solver used to size each step from the steps before it, so it could not
see an onset that started inside the step. Now it checks every solved step
against its own error estimate. When the step was too long, it takes it again
shorter, before anything downstream (the logic, the chip, the screen) has used
it.

**And at the rate its parts give.** The blinker's period now comes out within
a tenth of a percent of what its resistors and capacitor give. It is the same
whatever the timebase and on whatever machine. Before, it ran 1.3 % slow at the
editor's timebase. A capacitor sitting still on the chip's reference was
mistaken for one ringing, and that switched the timing capacitor onto a less
accurate integration rule. How slow it ran then depended on the timebase and on
the computer's rounding.

It costs little where nothing switches. On circuits that do, it pays for the
accuracy. The 555 blinker takes 1.6 times as many steps, the Arduino blink
1.2 times. The LED matrix takes fewer steps than before.

[#95](https://github.com/Agustin-Delgado/repath/pull/95)

---

## 21 November 2026 — A chip's supply legs carry its current

**The VCC wire of a chip now carries what the chip takes.** A 74HC04 lighting
an LED draws the LED's current in at its VCC leg, and an output sinking a load
sends it out by GND; an op-amp in a package does the same through V+ and V−,
and its inputs' bias current returns through them too. On top of that, every
package draws its own quiescent current off its datasheet: 3 mA for a 555,
0.7 mA for an LM358, a couple of microamps for a 74HC gate, milliamps for 74LS,
about 10 mA for an ATmega328P at 16 MHz. So a supply's reading is the sum of
the parts on it, and the current overlay animates the supply wires with the
engine's own figures instead of leaving them still.

Nothing about the outputs changed: they reach the same levels as before. What
one figure cannot say — CMOS switching current, a memory's draw while
selected, a lit LED matrix, an LCD's backlight — is listed in the backlog.
([#96](https://github.com/Agustin-Delgado/repath/pull/96))

---

## 21 November 2026 — One undo takes back everything an edit inside a block did

**Undo reaches the levels underneath.** Leaving a block whose pins moved
re-attaches the wires of its copies everywhere it is placed, the drawing
underneath included. Undo used to take back only the level you were on, so those
copies kept wires re-attached for an edit that, as far as that level knew, had
never happened. Now leaving is one step on every level it changed, and Undo and
Redo put all of them back exactly.

**Ports changed from the inspector, inside another block.** Renaming a port or
moving it to the other side or up the box, with another block open, now moves
the wires of the copies on the levels underneath as well — they used to be left
hanging until you came back down — and one Undo takes all of it back.

**Probes come back with what they were on.** Undoing a port rename used to put
the old name back on the pin but leave its probe on the new name, watching
nothing. The probes are now part of every step, on every level: Undo and Redo
put them back exactly, and picking or dropping a probe — by hand, or Run picking
a few for an empty scope — is a step of its own, so undoing an earlier edit no
longer takes it with it.

[#93](https://github.com/Agustin-Delgado/repath/pull/93)

---

## 21 November 2026 — The chip's timers, pins and serial port, closer to the datasheet

**Phase-correct PWM changes frequency cleanly.** Raising TOP in a phase-correct
mode (Timer0 or Timer2 mode 5, Timer1 mode 11) used to let the counter keep
climbing to the new TOP mid-period, stretching that one period. It now turns at
the old TOP and counts up to the new one on the next slope, as the chip does.
Timer1's modes 8 and 10 no longer toggle OC1A with COM1A = 01: on the chip the
pin stays the port's there.

**A software interrupt works on a pin with nothing wired to it.** Writing a
pin that is an output now raises its INT0/INT1 or pin-change interrupt whether
or not anything is connected to it — the datasheet's way of triggering an
interrupt from code.

**Serial stops cleanly.** Clearing TXEN with bytes still going out lets them
finish on the wire before TX is let go, instead of cutting the line mid-frame.
And a sketch printing in a loop for an hour no longer fills the engine's memory:
it keeps the newest bytes, as the serial monitor already did.

[#84](https://github.com/Agustin-Delgado/repath/pull/84)

---

## 21 November 2026 — Imported parts as their files describe them

**A pasted vendor model behaves like it does in SPICE.**
- **P-channel transistors.** A P-channel MOSFET card writes its threshold as a negative number, the way SPICE does. Those parts used to come in as transistors that were always on. Now they turn on where the datasheet says.
- **Parameters a card leaves out** take SPICE's defaults, not the values of this editor's own diode, transistor and MOSFET. A classic op-amp macromodel's clamp diodes used to drop 1.75 times the voltage they should.
- **Node names** inside a subcircuit are case-insensitive, as in SPICE.
- **A comment between two lines of a card** no longer loses the line after it.
- **Nodes named `sin`, `exp` or `value`** are read as nodes, instead of the whole line being refused.

**Readings and links.**
- **Rise time** is measured on the real edge, not from a smaller pulse just before it.
- **A folded burst** reports its true frequency, which used to be off by one edge.
- **Value fields** show 999.96 as 1 k, matching the label.
- **A link that would be too long** for chat apps now says so when you copy it.
- **A deliberately crafted link** can no longer hang the tab while it unpacks.

**Clear refusals instead of odd results.**
- **Part names.** A part named like one of the converters repath adds itself (`BAD3`) no longer stops the drawing compiling.
- **Error highlights.** An error that has nothing to do with the solve no longer highlights the parts of an old failure.
- **Non-physical values.** A temperature at or below absolute zero, a negative resistance, capacitance or inductance, or a negative MOSFET threshold is refused with the reason, instead of being run as something else.
- **Recorded steps.** "Copy the steps taken" now replays renames to names with spaces in them.
- **Live runs.** A live run that cannot use a frame's results now stops and says why, instead of looking stuck.

[#85](https://github.com/Agustin-Delgado/repath/pull/85)

---

## 21 November 2026 — Parts closer to their datasheets

**An LED lives on 21 mA.** An LED's default rating is now the 30 mA its
absolute maximum allows, not the 20 mA its forward voltage is quoted at, so a
red LED on 9 V through 330 Ω no longer burns out in 43 ms. Its forward voltage
falls as it warms, by the 2 mV a degree datasheets print, instead of rising,
and it drops exactly its quoted voltage at 20 mA. How bright it looks still
goes by the current, so a raised rating does not dim it. A rating you set
yourself stays as you set it; the old default moves.

**A relay holds.** Its contacts move at the pull-in voltage on the way up and
at the drop-out voltage on the way down, and stay put between: a coil at 3 V
no longer half-closes a relay that pulls in at 3.75 V, and one already pulled in
does not let go as its coil sags to 2 V.

**A fuse blows when a fuse would.** It carries one and a half times its rating
without blowing, as IEC 60127 asks of a fast glass fuse, where 1.1 times used
to blow it in 15 seconds; 2.75 times takes about half a second and ten times
a few milliseconds.

**Logic inputs switch where real ones do.** A 74HC input switches near half
its supply rather than at the 1.5 V and 3.5 V its datasheet guarantees, so an
RC delay into a gate lasts the 0.69 RC worked out on paper, not 1.2 RC. TTL
switches near 1.3 V. A microcontroller's port pin is a Schmitt input with its
datasheet's half volt of hysteresis.

**A MOSFET from the palette can switch a load.** The defaults are a small
discrete part's, about a 2N7000 or a BS250 — a few ohms on — rather than a
transistor on a chip at 1.7 kΩ. An LM358's input bias current now flows out of
its inputs, as its PNP inputs push it, so an offset through a source
resistance comes out the right way round.
[#89](https://github.com/Agustin-Delgado/repath/pull/89)

---

## 21 November 2026 — The solver stops stealing energy

**An oscillator keeps ringing next to a clock.** A tank, a crystal or an LC
filter drawn beside a pulse source, a clock or a microcontroller used to die
away within milliseconds: every edge anywhere in the drawing made the whole
circuit take a few heavily damped steps, and a lossless tank paid for each of
them. Now only the parts an edge actually reaches are damped, and a tank on its
own keeps its energy for as long as you run it. A tank started from a charged
capacitor keeps it too, at the default step.

**Turning a capacitor keeps its charge.** Changing a capacitance while a run is
going used to keep the voltage across it, which made charge appear from
nowhere; now the charge stays and the voltage moves, which is what a variable
capacitor does. An inductance keeps its flux the same way. A tank retuned live
rings on at the energy it had, instead of losing a quarter of it.

**Logic is part of every analysis.** The frequency sweep and the operating
point used to treat every logic output as sitting at half the supply, and a
circuit whose operating point was hard to find lost its clocks and logic
levels for the whole run. Both now start from the levels the logic really
settles to.

**Smaller fixes.** A 0 Ω resistor between large ones no longer skews the
voltages around it by several percent. A run played live takes no more steps
than the same run in one go. A single shot with an edge a hair before its end
finishes instead of hanging. A circuit with hundreds of parts that fails to
solve is explained in a moment rather than freezing the tab first.
[#91](https://github.com/Agustin-Delgado/repath/pull/91)

---

## 21 November 2026 — Blocks, pastes and drafts that hold together

**A block can no longer end up inside itself.** Pasting a box into its own
inside, or placing a block inside one you came in through, used to be allowed
and then crashed the editor on every redraw — and the saved draft brought the
crash back on every start. Both are refused now, with a note saying why.

**Nothing you use is deleted from under you.** Inside a block, removing a block
from the palette, or boxing up a group with the same name as one on the
drawing, could delete a definition the drawing underneath still used; an
imported part could be removed while a block was still built from it. The
editor carried on, but the link you then copied would not open for anyone
else, and the file would not load after a reload. Those removals are refused
now, and the ones that go ahead say so, with Ctrl+Z to bring them back — which
matters most on a phone, where a long press on a palette tile is a right-click.

**Copying carries everything the parts need.** An imported part copied into
another circuit brings its definition along, and a paste brings only the blocks
the pasted parts use, instead of every block of the circuit it came from.

**A paste does not join nets by accident.** Pasting a circuit next to itself
used to wire its pins straight onto whatever they landed on. A paste with no
place picked now steps further away until it lands clear; one at the cursor
that would join two nets is refused, the way a move is. A single part dropped
on a wire still goes in series.

**Every copy of a block keeps its wires.** Editing a block, renaming it or
moving its ports re-attaches the wires on every copy — including the copies
inside other blocks and on the drawing underneath, which used to be left with
wires hanging. A probe on a port you renamed stays on it.

**Also:** groups drawn inside a block survive a share link; undoing an opened
example or a cleared drawing brings back the probes and settings with it; a
saved draft that cannot be built is left alone instead of breaking the app on
every start; the app starts in a browser that blocks site data, and says so
when it cannot keep your work; an old draft of a tab still open is no longer
pruned; and coming back up from a draft restored several blocks deep shows
each level whole.
[#88](https://github.com/Agustin-Delgado/repath/pull/88)

---

## 21 November 2026 — Runs that stop when they are told to, and fields that keep their values

**Switching to the frequency sweep stops the run.** It used to only say it had:
the transient sweep kept solving behind the Bode plot, a buzzer kept sounding,
and coming back offered to resume a run that had never stopped. A stopped run
that an edit would no longer match is now put away instead of being started
again, so Stop followed by a change no longer sets the circuit running, and
clearing the drawing no longer puts up "Could not simulate" for an empty sheet.
A finished single shot that you edit is caught again as a single shot.

**Opening a block no longer says "No ground".** The inside of a block was
checked as a circuit of its own, so a block whose ground was outside it — where
a ground belongs — read as broken, and Run failed. The banner now speaks for
the whole circuit, and Run inside a block asks to be pressed from the drawing.

**The inspector stops rewriting values you only looked at.** Tabbing through a
field wrote back the four figures it shows: a 32.768 kHz crystal became
32.77 kHz. Only what you type goes in now. A value with the wrong unit — `5 V`
at a resistor — is refused instead of read as five milliohms, `100
nanofarads` is understood, typing `0.5` into a kilohm field after a pause stays
in kilohms, and a value set in the inspector shows on the drawing at once.
Names with spaces, dots, colons or commas are refused, since those are how the
names inside a part are joined.

**Keyboard and controls.** Ctrl+R reloads the page again instead of rotating
the selection, and Alt+arrow goes back instead of nudging. The × beside a probe
placed on the drawing removes it (one Ctrl+Z brings it back). Undo and Redo are
greyed out when there is nothing to undo or redo. `/` finds a part from the
examples tab too. The command palette's highlight stays on its row while a run
starts or stops, and Run and Stop show Space beside them. On a phone, the
closed side panel is out of the Tab order. Zooming the timebase with the wheel
writes one step into "Copy the steps taken", not one per notch.
[#86](https://github.com/Agustin-Delgado/repath/pull/86)

---

## 21 November 2026 — A scope that fits what it shows, and a header that fits a phone

**Every lane name reads whole.** The scope's left margin widens for long net
names instead of cutting their first letters off, and a name too long even
for that is shortened from the middle, so both ends still tell two lanes apart.

**Many logic lanes no longer crush the plot.** Lanes shrink to make room, the
analog plot keeps at least a third of the height, and lanes there is no room
for at all are counted in a note rather than drawn over the time axis.

**The scope's numbers are what's on screen.** The grid and its volts stay put
when one channel's gain is turned up. Measurements are taken over the window
you are looking at, not everything in memory. A node sitting at zero reads
0 V instead of a few femtovolts of rounding, and the footer says how long the
run really took instead of "0 ms".

**The Bode plot stays in its panels.** A deep notch no longer runs the
magnitude curve down through the phase panel, the phase axis is marked in
divisions of a turn (0°, −90°, −180°), two probes with the same name no longer
break the readout, and the readout has a solid background over the curves.

**A phone or a narrow window can reach everything.** At 900 px and under, the
simulation settings scroll sideways with a fade at the edge that has more, and
File, Share, Undo, Redo, Clear and the symbol standard sit in one menu that
never scrolls away. The transport bar fades the same way. The drawing is
fitted again when the window or the scope changes size, unless you have moved
it yourself, in which case what was in the middle stays in the middle.

**Easier to read and to reach.** Text follows your browser's font size
setting, and nothing is smaller than about ten pixels at the default. Units
are written the same way everywhere ("4.7 mV", "5 ms"). Toasts appear at the
top of the drawing instead of over the scope's time labels. Pressing Tab on a
fresh page offers "Skip to the drawing", past the hundred-odd palette buttons.
The scope stays sharp when the window moves to a screen with a different
scale, and the buzzer no longer clicks when a run stops.
[#87](https://github.com/Agustin-Delgado/repath/pull/87)

---

## 21 November 2026 — Symbols, currents and examples that read right

**Symbols say what the part does.** The PNP's arrow sits on its emitter, not
its collector, and the MOSFET arrows point the right way for each channel. The
plus and minus on an op-amp and a source stay upright however the part is
turned, instead of reading as a bar. In IEC/GOST mode the op-amp is the boxed
symbol those standards draw.

**Current flows the right way.** A current source, a common-anode digit, a
buzzer and a negative regulator (79xx) animate their current in the direction
it actually goes, and a regulator's input and output currents add up.

**Wires behave off the grid.** A wire to a pin that is off the grid gets a
clean right-angle route, you can tap a branch off an off-grid wire, a pin in
the middle of a wire gets its junction dot, and tidying a big drawing no
longer slows down with its size.

**The examples open clean.** No "check the wiring" card about pins nobody
wires (a digit's decimal point, a logic output nothing reads). The RLC
band-pass plots the band-pass node. A source's label shows its offset
("12 V ± 3 V 1 kHz"). A column of identical resistors is labelled once
(R1–R7, 330 Ω) instead of in a pile, probe names point the way the probe does,
and examples that place their own probes plot those and nothing else.

**Smaller things.** The LCD, the LED matrix and the servo have a Modules
shelf, the probe a Measuring one. Warnings name pins as drawn (`V1.+`, not
`V1.plus`), and a net label's count reads `R1.a · R2.a +3`.

[#90](https://github.com/Agustin-Delgado/repath/pull/90)

---

## 20 November 2026 — Saving from inside a block keeps the whole circuit

**Save and Share work wherever you are.** With a block open for editing, File
→ Save and Share used to write only what was on screen: the block's inside.
Opening that file or link lost the drawing around it, and the block lost what
you had just changed in it. Now both write the whole circuit, with the edits
inside the open block (or blocks, when one is open inside another) in place,
exactly as if you had closed them first. You stay where you were, inside the
block, with your undo history intact. The file or link opens on the drawing;
which block was open is not part of it.
[#83](https://github.com/Agustin-Delgado/repath/pull/83)

---

## 20 November 2026 — The watchdog bites

**The chip's watchdog works now.** A sketch that calls `wdt_enable()` and then
stops calling `wdt_reset()` — because it hung, or because that is how it means
to restart — is reset when the time-out runs out, 16 ms to 8 s as it asked,
and starts again from `setup()`. Until now the watchdog was registers and
nothing more, and the run only warned that it was armed; that warning is gone.

**It can wake a sleeping chip, too.** With the watchdog's interrupt on, a
sketch that puts the chip to sleep is woken by it every time-out, which is how
battery projects sleep for seconds at a time. Both at once — an interrupt
first, a reset the time after if the sketch does not answer — works as the
datasheet has it.

**The Uno restarts the way a real one does.** Its bootloader clears MCUSR and
switches the watchdog off after every reset before the sketch runs, and that
is done here too, so the usual software reset — `wdt_enable(WDTO_15MS);` and
an endless loop — restarts the sketch once and it runs on. The bare ATmega328P
has no bootloader: there MCUSR says the watchdog reset it, the watchdog is
still on at 16 ms, as the datasheet has it, and a sketch has to switch it off
early in `setup()` — `MCUSR = 0; wdt_disable();` — or be reset again.
[#82](https://github.com/Agustin-Delgado/repath/pull/82)

---

## 20 November 2026 — When a circuit cannot be solved, it says where

**A failed run points at the circuit.** Two batteries straight across each
other, a coil across a source, a source with a wire drawn across it, a diode or
an op-amp the solver cannot settle: instead of "singular matrix near v(n3)",
the parts and the nets to blame turn red on the drawing, and the issues box
lists them — hover a net there to light it up, click a part to select it. The
banner says what went wrong in the names you see on the page, and the engine's
own message is still there on hover.

**The engine names its culprits.** Every failed operating point or transient
step now carries the nodes and the devices responsible, so a script driving
repath-core gets "(V1 and V2, at node a)" rather than a bare error. Working
that out happens only once a run has failed for good; a run that succeeds does
exactly the same work as before.
[#81](https://github.com/Agustin-Delgado/repath/pull/81)

---

## 20 November 2026 — Turn a knob while the circuit runs

**Changing a value no longer starts the run over.** Set a potentiometer's
wiper, a resistor, a capacitor, an inductor, a variable capacitor or a
source's level while a sweep is going, and the change happens at the instant
the run has reached, the way flipping a switch does. Everything before it stays
as it was solved. In **Servo on a knob**, moving the wiper now makes the servo
swing to the new angle from where it is, where before the whole run replayed
from 90°. On a scope, an RC with its resistor changed mid-run bends right at
that moment. Changes to what the circuit is made of still start a new run:
adding, moving or removing parts and wires, loading a program, changing the
temperature, or changing a source's frequency.
[#80](https://github.com/Agustin-Delgado/repath/pull/80)

---

## 20 November 2026 — A file format that says which version it is

**Saved circuits are `.repath` files now,** and they, share links and the draft
a reload comes back to are one document that says which version of the format
it is. Every link and file made before this still opens exactly as it did —
the tests keep a link to every built-in example, made before the change, and
check each one still decodes to the same circuit — and so do drafts left in the
browser by the previous build. Files saved as `.repath.json` open too.

**A circuit from a newer repath says so.** A file saved by a newer version used
to be read as far as this one understood it, and a link said only that it came
from a different version; now either is refused whole, with a message saying
to reload for the latest repath. Links are no longer than before.
[#79](https://github.com/Agustin-Delgado/repath/pull/79)

---

## 20 November 2026 — SPI on the wires, and an LED matrix to drive with it

**The chip's SPI works now.** `SPI.transfer()` clocks the byte out on D13
(SCK) and D11 (MOSI), bit by bit at the rate `SPISettings` asks for, in any of
the four modes and either bit order, and reads D12 (MISO) as it goes, so what
comes back is whatever the other side sent. Until now a transfer finished at
once and brought back nothing. A scope on D11 and D13 shows the clock and the
data — zoom in to a few microseconds, since at a coarse timebase the edges fold
into a burst — and a 74HC595 built from the logic parts takes the bits in.

**An 8×8 LED matrix on a MAX7219 is in the palette,** under Semiconductors with
the other displays: the red module with DIN, CS and CLK down one side. Searching
for max7219, led matrix, 8x8 or ledcontrol finds it. Wire DIN to 11, CLK to 13
and CS to 10, as every LedControl tutorial does, and the dots light the way the
sketch sets them, with the intensity it asks for. The new example **Arduino Uno
and an SPI LED matrix** shows a smiley and a heart in turn.

**When the SPI stops being a master, the run says so.** Making D10 an input and
letting it go low after `SPI.begin()` turns the chip into an SPI slave, as on
the real part, and slave mode is not simulated: the inspector and the issues box
say what happened rather than leaving the matrix dark with no reason given.
[#78](https://github.com/Agustin-Delgado/repath/pull/78)

---

## 20 November 2026 — A buzzer you can hear

**The piezo buzzer is in the palette,** under Passive, found by piezo, buzzer,
tone or speaker. Its + leg goes to a pin, the other to ground, the way the
two-legged ones in Arduino kits are wired.

**It shows what it is being played at.** While a sketch's `tone()` drives it —
or a pin toggled by hand, or a PWM output — the drawing puts the frequency and
the note over it, 523 Hz · C5, and the inspector says the same for the instant
on the screen. Between notes it says nothing, and `noTone()` is silence.

**Turn Sound on and you hear it.** The button sits beside the speeds when the
circuit has a buzzer, and in the buzzer's inspector. It is off until you click
it, as a page has to be. Each note keeps the pitch the circuit drives it at;
the speed sets how long it lasts, so 1:1 plays a tune at its tempo and 0.25×
holds every note four times as long.

**There is an example to start from:** an Uno playing Twinkle, Twinkle, Little
Star on pin 11.
[#77](https://github.com/Agustin-Delgado/repath/pull/77)

---

## 20 November 2026 — A servo for the sketch to turn

**A hobby servo is in the palette,** under Semiconductors beside the displays:
the SG90 seen from above, its three wires GND, VCC and SIG, and a horn on the
output shaft. Searching for servo, sg90 or motor finds it.

**Wire SIG to a pin and a Servo library sketch turns it.** The servo times
each pulse on SIG — 544 µs is 0°, 2400 µs is 180°, so `write(angle)` lands on
that angle — and the horn swings there at an SG90's speed, a tenth of a second
for 60°, drawn where the run has it and scrubbed back with the timeline. With
the pulses gone, after `detach()` or with nothing on the pin, it holds where it
is, and a pulse that is not a position — `analogWrite()` on the same pin, say
— is ignored. Selected, it says its angle, the last pulse and whether that
pulse was taken, and what it draws from its supply: a steady 10 mA.

**Servo on a knob** does what the Servo library's Knob sketch does, on an
Uno, with Timer1 making the pulses: set the
potentiometer's wiper in its inspector and the horn swings to match.
[#76](https://github.com/Agustin-Delgado/repath/pull/76)

---

## 20 November 2026 — An Uno counting on a seven-segment digit

**A new example, Uno counting on a digit:** an Arduino Uno shifting 0 to 9
into a 74HC595, a number every half second, and the 595 lighting a
common-cathode digit through a resistor per segment. Three pins drive all
eight segments, the way most sketches do it.

**A segment burns out on its own now, and says so.** Wire one bar of a digit
straight to a pin with no resistor and that bar goes dark and charred while
the rest stay lit, and the circuit panel names it: "DS1 segment b". The same
goes for each LED of the four-digit display and the bar graph. Before, the
segment went dark with nothing to say why.

**A 74HC595 with QHS left open no longer warns.** That pin is only for
chaining a second 595, so with one chip it is meant to be left unconnected.
[#75](https://github.com/Agustin-Delgado/repath/pull/75)

---

## 13 November 2026 — A 16×2 LCD for the microcontroller to talk to

**The I²C character display is in the palette,** under Semiconductors with the
other displays. It is the blue 16×2 module with the little board on its back,
four pins: GND, VCC, SDA and SCL. Searching for lcd, 1602, i2c lcd, pcf8574 or
hd44780 finds it. Its address is in the inspector, 0x27 unless you choose
otherwise, with 0x3F for the boards that come with the other chip.

**Wire SDA to the ATmega328P's A4 and SCL to A5, or to the SDA and SCL pins of
an Uno, and a LiquidCrystal_I2C sketch writes on it.** The dots light as the
sketch prints, custom characters from `createChar()` included, and the cursor,
the blinking block, scrolling and the backlight all do what the sketch tells
them. It takes the real controller's time over each command, so a sketch that
skips the waits shows what it would on a bench. Scrubbing the timeline back
shows what the glass said then.

**When it stays blank, the editor says why.** A module with SDA and SCL swapped,
on other pins, or with no supply is pointed out before you press Run, and a
sketch addressing 0x3F when the module is set to 0x27 is told, during the run,
that nothing answered. With nothing on the bus at all, the I²C notice now
reads that way too, rather than saying I²C is not simulated.
[#74](https://github.com/Agustin-Delgado/repath/pull/74)

---

## 13 November 2026 — Type to your sketch

**The chip hears serial now.** `Serial.read()` gets what arrives on RX (D0),
read off the pin the way the real chip reads it, so a second chip's TX wired
to it is received too, and a sender at the wrong baud rate arrives as the
garbage it would on the bench.

**The inspector's Serial section has an input box.** While a run goes, type a
line and press Send: it reaches D0 the way an Uno's USB converter sends it,
with the line ending and the baud rate you pick, as in the Arduino IDE's serial
monitor. If the sketch listens at another rate, or has not turned its receiver
on, the inspector says so.
[#73](https://github.com/Agustin-Delgado/repath/pull/73)

---

## 13 November 2026 — The whole Arduino Uno

**An Arduino Uno is on the Microcontrollers shelf,** drawn as the board seen
from above, USB on the left, with its headers where the real ones are and
each pin labelled as printed: 13, ~11, TX→1, A0, 5V, GND. Hovering a pin says
what the chip calls it too, so 13 reads as PB5. Searching for arduino, uno or
board finds it first.

**It needs nothing around it to run.** It powers itself as if plugged into
USB: 5V and 3V3 hold their voltages for anything wired to them, and GND is the
circuit's ground, so no supply or ground symbol is needed. Load the same .hex
as for the bare chip and press Run — it is the same ATmega328P inside, with
the same inspector, serial output and caveats.

**The parts on the board are there too.** The L LED lights when pin 13 is
high, through the buffer the real board has, so pin 13 still works as an
input; the green ON LED is lit while the board is powered; and a button from
RESET to ground restarts the sketch, against the board's own 10 kΩ pull-up.

**A new example, Arduino Uno blink,** runs the Microcontroller blink program on
the board: L blinks once a second, an LED on pin 12 lights while a button is
held, and a second button resets it.
[#72](https://github.com/Agustin-Delgado/repath/pull/72)

---

## 13 November 2026 — `analogRead()` measures the circuit

**A sketch reads the voltage on A0 to A5.** A potentiometer, a divider or a
sensor on one of the chip's analog pins is what `analogRead()` returns, from 0
to 1023 against AVCC as on an Uno, against the internal 1.1 V after
`analogReference(INTERNAL)`, or against the AREF pin after
`analogReference(EXTERNAL)`. Turn the knob between runs and the serial monitor
prints the new number; a ramp or a waveform on the pin is read at the moment
each conversion samples it, so a fast signal shows up as it would on the chip.

**It takes the time it takes.** A conversion lasts 13 clocks of the converter,
25 for the first, which at the Uno's 125 kHz converter clock is 104 µs and
200 µs: a sketch timing its own loop sees the same numbers as on a board. Free-running mode and the
conversion-complete interrupt work too.

**Wire AVCC and AGND.** The converter measures against them, as on the real
chip; with AVCC left unwired every reading above ground is 1023. Reading the temperature
sensor or triggering conversions from a timer is not simulated yet, and the run
says so when a sketch does. [#71](https://github.com/Agustin-Delgado/repath/pull/71)

---

## 12 November 2026 — An Arduino's chip, running your sketch

**The ATmega328P is on a new Microcontrollers shelf.** It is the chip on an
Arduino Uno, in its 28-pin package, and searching for arduino, uno, avr or
328p finds it. Pins keep their datasheet names on the drawing; hovering one
says what the Uno calls it too, so PB5 reads as D13.

**It runs the .hex the Arduino IDE exports.** Select the chip and load the file
in the inspector, or paste it: it says how much of the 32 KB the program uses,
or what is wrong with the file, before you press Run. Sketch → Export Compiled
Binary in the IDE writes one. The program is saved and shared with the drawing.

**Its pins behave like the real ones.** A button from a pin to ground works
with no resistor when the sketch uses INPUT_PULLUP, because the pull-up is
there, and RESET restarts the program when pulled low. Its EEPROM keeps what
the sketch writes through a reset, starts erased on every run, and takes the
real chip's few milliseconds to write.

**What it prints over serial shows in the inspector** while the run goes, and
a program that crashes — one built for another chip, or one that runs off its
end — says where it stopped instead of silently doing nothing. A sketch that
uses a part of the chip not simulated yet, such as `analogRead()` or I²C,
is told so while it runs, rather than handed a 0 that looks measured.

**A new example, Microcontroller blink,** blinks an LED once a second, lights
another while a button is held and counts over serial, from a small program
written for it.
[#70](https://github.com/Agustin-Delgado/repath/pull/70)

---

## 1 October 2026 — Editing and operating stop getting in each other's way

**Switches are worked only while a run is going.** Stopped, a click on a switch,
toggle or push-button selects it and a drag moves it, like any other part —
it no longer flips as you pick it up. Running, a click works it and does not
nudge it out of place. Where a switch starts is set in the inspector.

**The relay says which contact is which, and moves.** NO, NC and COM are
printed on the symbol, and during a run the blade is drawn on NO while the coil
holds it in.

**Shorter hints in the inspector.** The notes under each value were trimmed to
a line that helps set it, or removed where the label already says it all.

---

## 30 September 2026 — Labels you can move and type over

**A part's name and value can be dragged.** Pick up "R2" or "100 kΩ" on the
drawing and put it where it does not sit on a wire; the part stays where it is.
The spot is saved with the drawing and travels in a share link.

**Double-click a label to type over it.** The name is renamed in place, and the
value is read the way you would say it: `330` on a resistor is ohms, `330 mohm`
is milliohms, `330 Mohm` megohms, and `4k7`, `2.2 megohms` or `100 nanofarads`
all work too. A unit that does not fit the part — farads typed at a resistor —
is refused with a note rather than guessed at.

**A name typed in the inspector is kept when you click away.** It used to need
Enter: clicking the drawing changed the selection before the field let go, so
what was typed never reached the part.

---

## 29 September 2026 — A push-button, and Run under the drawing

**A push-button you hold down.** It is in the palette with the passive parts.
While a run is playing, press it on the drawing and its contacts close — or
open, if it is a normally-closed one — for exactly as long as you keep the
pointer down, bounce included, and they spring back when you let go. The
switch's timed push-button action is still there for a press at a known
moment.

**Run sits with the rest of the transport.** It moved from the top bar to the
bar under the drawing, first in line before Single and Reset. The top bar lost
its tagline and the engine version on the way.

## 25 September 2026 — Drag the playhead

**The playhead can be dragged.** With the sweep stopped, pick up the blue line
in the scope and move it to walk through the run at whatever pace you like; a
click only ever jumped it. The cursor turns into a left-right arrow over the
line. Dragging anywhere else still slides the view along.

## 23 September 2026 — A workspace you can arrange

**Examples live in the sidebar.** The left panel has two tabs, Components and
Examples. The examples are filed as analog, logic and mixed signal, each says
in a line or two what it shows, and typing finds them by name or description.

**The panels resize, and the scope folds away.** Drag the edge of either side
panel, or the top of the scope, to give the drawing more or less room;
double-click an edge to put it back. The chevron at the end of the transport
bar folds the scope down to that bar. The arrangement is remembered in this
browser.

**Share leaves the address bar alone.** It copies the link and nothing else;
if the clipboard refuses, the link is shown so it can be copied by hand.

**Also:** a button to clear the drawing (one undo brings it back); pointing at
a wire lights its signal in the scope's list, as pointing at the signal already
lit the wire; the interface is set in Geist and Geist Mono.

**On a phone held sideways** the drawing was squeezed to nothing and the
drawers with it. The drawers now take the whole height of the screen, the
scope a third at most, and Fit leaves a margin that suits a small screen.

---

## 23 September 2026 — Heat that takes time, and EEPROMs that write like one

**Parts heat up and cool down the way real ones do.** An LED and a fuse each
have a fast thermal mass and a slow one. A short still kills an LED in a third
of a millisecond, but thirty percent over its rating now takes milliseconds,
and the pulse rating an LED datasheet prints — five times the current at a
tenth duty — is survived. A fuse blows on its `I²t` when shorted and takes
about a second at half again its rating.

**Writing an EEPROM from a circuit works like the real part.** The 28C16 takes
a millisecond per byte and the 28C256 loads up to 64 bytes of a page before
spending ten milliseconds on them; meanwhile I/O7 reads back the complement of
what is going in, so a program can poll for the end of the write. As on the
part, a write needs OE high.
[#64](https://github.com/Agustin-Delgado/repath/pull/64)

---

## 23 September 2026 — Fuses, transformers and memory

**A fuse that blows.** It carries its rating for ever; past that it heats by
the `I²t` its datasheet prints, opens, and stays open for the rest of the run,
charred on the drawing like a burnt LED.

**Transformers and coupled inductors.** Two windings, a turns ratio and how
tightly they are coupled. A sine goes across stepped up or down, DC does not.

**A variable capacitor**, set between its smallest and largest value like a
potentiometer's wiper.

**A four-digit seven-segment display**, twelve pins for thirty-two LEDs, lit
one digit at a time. LEDs now cool down between bursts, so a segment driven at
four times its rating a quarter of the time lives, as it does on a real board,
while one held on at that current still dies.

**Memory.** The 6116 and 62256 static RAMs, and the 28C16 and 28C256 EEPROMs,
whose contents you type in the inspector as hex. The **EEPROM and a scanned
display** example uses one as the lookup table for four digits showing 1 2 3 4.
[#63](https://github.com/Agustin-Delgado/repath/pull/63)

---

## 23 September 2026 — Parts that follow their supply

**A sagging supply sags the parts on it.** An op-amp package's output stops
short of its supply as it is at that moment, not as it was when the run
started, and a Schmitt trigger switches at its share of the supply it has now.
Run an LM358 from a battery going flat and watch its ceiling come down with it.

**Regulators that protect themselves, and ones that go below ground.** Short
a 7805 and about an amp and a half flows rather than as much as the input can
give; the limit is a field of its own. The 7905, 7912 and 7915 hold their
output that far below ground.

**The L293D**, for driving a motor either way round from two logic pins, with
the clamp diodes that give its back-EMF somewhere to go.
[#62](https://github.com/Agustin-Delgado/repath/pull/62)

---

## 23 September 2026 — Chips that are not all logic

**The 555.** Wire it astable and it blinks at the rate the datasheet formula
gives; tie RESET low and it stops. There is a **555 blinker** example to start
from.

**Op-amps and comparators as the parts you buy.** The LM358 and LM324 for a
single supply, the TL072 and TL074 for a split one, and the LM741. Each one
clips where its supply says: a 5 V LM358 will not give you 5 V out. The LM393
and LM339 comparators pull their output down and need a pull-up, as the real
ones do.

**Schmitt triggers.** The 7414, 74132, 40106 and 4093 switch at two
thresholds, so a slow or noisy input gives one clean edge — and one gate with a
resistor and a capacitor is an oscillator.

**Switches, drivers and regulators.** The 4066 analog switch, the ULN2003 for
relays and motors, and a regulator part that is a 7805, 7809, 7812, 7815 or an
LM317 you set with two resistors. It drops out when the input gets too close
to the output, and draws its own few milliamps.

**An op-amp that settled nowhere now settles.** A follower on a single supply —
an op-amp whose lowest output is at ground, with its output wired straight
back to its input — could fail to find its starting point at all. It now gets
there.
[#61](https://github.com/Agustin-Delgado/repath/pull/61)

---

## 23 September 2026 — Sixty chips, and the parts around them

**Chips.** Twenty-seven more, which makes sixty, each on the legs its
datasheet gives it:
- Counters: the 74163 (synchronous clear), the 74193 up/down, the 4017 decade
  counter with ten outputs, and the 4040 twelve-stage ripple counter.
- Shift registers: the 74164 and 74165, the 74194 that shifts both ways, and
  the 74595 that every LED project chains.
- Decoders and friends: the 74139, the 74148 priority encoder, the 4028 and
  the 74153.
- Arithmetic: the 74283 four-bit adder and the 7485 comparator, which chains.
- Parts that let go of a wire, so several can share one: the 74125/74126
  buffers, the 74244 and 74245 bus drivers, the 74373 latch and the 74374
  register.
- Also: JK flip-flops that act on the falling edge (7473, 74107, 74112), the
  7411 and 7430, and the 4049/4050 buffers.
- The Chips shelf is filed by job — gates, flip-flops, counters, shift
  registers and so on — so "a counter" can be found without knowing it is
  called 4017.

**Parts.**
- A potentiometer (search "trimmer" too), set by where its wiper sits.
- A changeover switch that you throw with a click, like the plain one.
- A relay, whose contacts move when enough current runs through its coil.
- A crystal that rings at the frequency on its label, a battery that sags
  under load, a lamp, and a ten-bar LED bar graph.
- The diode's Schottky preset has its own symbol, and the diode answers to
  1N4148, 1N4007, 1N4733 and 1N5819.
[#60](https://github.com/Agustin-Delgado/repath/pull/60)

---

## 22 September 2026 — Finding things by name

The catalog, the commands and the circuit itself all keep growing, and walking
through shelves and lists to find something stops working long before they
stop growing. So everything can now be asked for by name.

**Parts.**
- Press `/` and type — `7400`, `npn`, `cap`, `zener`, `74hc00` — and `Enter`
  puts the part in your hand. Parts answer to their number, their family and
  the words people use when they do not know ours.
- The parts you placed last wait at the top of the palette, and the shelves
  fold away; the chips start folded.

**Everything else.**
- `Ctrl+K` finds any part, any command and any example, with the keyboard
  shortcut written beside each one. `Ctrl+S` and `Ctrl+O` save and open, and
  `W` picks up the wire tool.
- The examples are shelved as analog, logic and mixed signal.

**A calmer screen.**
- One Run button. The transport under the drawing used to have a Run of its
  own that carried on instead of starting over; it now says **Resume**, and
  only when there is a stopped sweep to resume.
- The scope lists what it plots, with its knobs, and finds any other net by
  name under **Add a signal**, instead of listing every net in the circuit.
- The inspector keeps the device-physics values under **More settings**, and
  with nothing selected it shows what the circuit holds and the keys to know.
- Confirmations — a link copied, the steps copied — appear for a moment at
  the bottom instead of relabelling the button that was pressed.
[#59](https://github.com/Agustin-Delgado/repath/pull/59)

---

## 22 September 2026 — An audit, and what it fixed

A read of the whole code base for wrong answers, crashes and what would not
scale. What changed, from your side:

**Answers that were wrong are right.**
- Frequency sweeps of diode and LED circuits include the diode's series
  resistance; the gain was off by up to 2.3×.
- A chip whose supply or ground leg is missing, or tied to the wrong place,
  no longer simulates perfect logic: it says it is not powered, and its
  outputs read as undetermined.
- An imported `.subckt` keeps its DC values, and a line repath cannot read
  (a waveform, an expression, `POLY`) is reported instead of misread.
- Rise time, overshoot and duty cycle read correctly on steep edges and on
  captures that are not whole cycles.
- A shared link or saved file opens at the sender's temperature, logic
  family, tolerance sample and frequency range, not yours.
- A push-button released while still bouncing registers the release on time,
  and a logic input toggled during a run takes effect from that moment.

**Things that froze or crashed don't.**
- A loop of logic gates with no delay shows an error naming the nets instead
  of freezing the tab. An infinite sweep, a circuit too large for the solver
  or a model parameter of zero gets a clear message instead of killing the
  simulator.
- A broken or newer link is refused with a message instead of leaving the
  editor stuck. Two probes with the same name, or two imported parts whose
  names differ only in case, no longer break the scope or the palette.
- A tolerance sweep no longer freezes the page.

**Editing is safer.**
- Picking an example can be undone, and so can edits made inside a block
  after leaving it. Undo can no longer fire in the middle of a drag, and a
  refused edit no longer wipes redo.
- A part pasted onto a wire goes in series instead of being shorted, and two
  wires meeting on a third are never separated by tidying.
- Fields accept units: `5ms`, `10uF`, `4.7kΩ`. Typing a probe name is one
  undo step, not one per letter.
- Keyboard users can press buttons with Space, Ctrl+C copies selected text,
  and toggle buttons say whether they are pressed.

**Big drawings stay fast.** Routing, tidying and dragging on a page of
hundreds of chips and thousands of wires went from seconds to tens of
milliseconds; the scope draws only what it shows, never dropping a spike;
the animation sleeps when nothing is running. Time labels stay readable at
any point of a long run, a trackpad zooms the scope smoothly, and a long wire
crossing a zoomed-in view keeps its live colour.
[#58](https://github.com/Agustin-Delgado/repath/pull/58)

---

## 22 September 2026 — Your work is kept as you go

**Nothing is lost to a reload, a closed tab or a power cut.** Every change is
written to the browser as it happens, and the app opens where it was left:
the drawing, the probes, the run's settings, the scope's knobs, even a block
that was open for editing. After sharing, the changes made since the link
win over the link on a reload — they are newer, and they are yours — and
opening that link again elsewhere offers the link as it was sent, one click
away. Loading an example, a file or a different link starts a fresh draft
rather than writing over the one on screen, and two tabs never overwrite each
other. Nothing leaves your machine: the drafts live in the browser, like
everything else.
[#57](https://github.com/Agustin-Delgado/repath/pull/57)

---

## 21 September 2026 — A pasted box is a block of its own

**Copying a box copies the block.** Pasting or duplicating a box used to put
down a second copy of the same block, so renaming or editing the copy changed
the original too — which is what a copy is for, until it is copied to be
turned into something else. A pasted box now gets a definition of its own,
numbered after the original ("Second Hand 2") and ready to be renamed, with
the wires pasted alongside it still on its pins. Placing a block twice from
the palette is still the same block twice, and **Make its own block** (below)
parts those.
[#56](https://github.com/Agustin-Delgado/repath/pull/56)

---

## 21 September 2026 — A copy of a box can be made a block of its own

**Make its own block, in the inspector, gives one copy of a block a definition
of its own.** A second copy of a box is the same block twice, the way two 7400s
are the same chip — rename it or edit it inside and both change. That is what
a copy is for, until it is copied to be turned into something else: a "Second
Hand" duplicated to draw the minute hand from was renamed, and the second hand
was renamed with it. The inspector now says how many copies a box is one of,
and a copy can be made its own block — numbered after the original, to be
renamed — and edited without the others following.
[#55](https://github.com/Agustin-Delgado/repath/pull/55)

---

## 21 September 2026 — A box on its side wears its name in the middle

**A block's name, and a chip's part number, sit in the middle of a body turned
a quarter.** The name runs along the bottom edge, under the ports, and is
drawn upright whichever way the box is turned — so on a box turned on its
side it straddled a side edge, half of it outside. The middle of the body is
the one place clear of the ports either way, and that is where it goes now,
on a chip too.
[#54](https://github.com/Agustin-Delgado/repath/pull/54)

**Boxing up leaves no wire inside ending in mid-air.** A wire from a part's
pin that ended on the side of a wire leaving the parts came inside with them,
while the wire it met stayed out and was re-attached to the box: a stub
ending on nothing, which is exactly the wire the editor refuses to draw. The
port on that pin is the join now, and the stub is dropped.
[#54](https://github.com/Agustin-Delgado/repath/pull/54)

---

## 20 September 2026 — Boxing up a part wired round its own outside

**A box's pins are planted clear of a wire that loops round the parts.**
Boxing up three flip-flops of a counter was refused with "would put PWR10.v
on the same net as PWR11.v": one of them had its inverted output wired to
its own clock the long way round, past the right of the package, and the
box's right-hand pins were planted a fixed step outside the parts — exactly
the column that leg ran down. Five pins on one wire, five nets as one, and
the check that refuses such a box did its job. The pins now go past
everything wired inside, not just past the parts.
[#53](https://github.com/Agustin-Delgado/repath/pull/53)

Opening that box back up is still refused on that drawing — it was before
this, too — and is written up in the backlog.

---

## 20 September 2026 — Ctrl-click picks parts one at a time

**`Ctrl`-click adds a part to the selection, and takes it out again.** Only
`Shift` did that before, and `Ctrl` — the key every file browser uses for
the same thing — did nothing. Both work now, on a part, on a group's name
and around a box dragged over things; `Cmd` on a Mac too. A `Ctrl`-click
on empty space leaves the selection as it is.
[#52](https://github.com/Agustin-Delgado/repath/pull/52)

---

## 19 September 2026 — Boxing up never rewires the circuit

**Boxing parts up keeps every net apart, and says so if it cannot.** The
wires to a box's pins were routed against a page where the other wires to
the box were still in mid-air, so several inputs fed from the same side came
down the same column beside the box, each with a corner on the last, and
were one net when the box was done. They are routed one after another now,
each around the ones already drawn. And boxing up, like turning or dragging,
is checked afterwards against the circuit it started from: if the box would
join two nets in any way at all, nothing changes and a notice names them.
[#51](https://github.com/Agustin-Delgado/repath/pull/51)

**Opening a box up keeps every net apart too.** Two things could join nets
on the way out: a wire drawn across the box while the parts were away, which
a returning pin came down on, and a wire inside the box whose end happened
to sit exactly where a pin of the box had been, which was re-routed as if it
had been plugged into the box. The first is routed out of the way; the
second is left as it was drawn; and the same check refuses anything else.
[#51](https://github.com/Agustin-Delgado/repath/pull/51)

## 19 September 2026 — Arrange the pins on a box

**A block's pins can be moved from the inspector.** Under each port of a
selected block there are now three buttons: up and down move the pin a step
along its side of the box, and the arrow puts it on the other side (which
is what makes it an input or an output). Until now the only way was to open
the block and move or reconfigure the port parts inside; that still works,
and the order set here wins over where they sit. The wires follow the pins,
and every copy of the block follows.
[#50](https://github.com/Agustin-Delgado/repath/pull/50)

## 19 September 2026 — A longer name grows the box downward, and no wire runs under the outline

**A name on more lines grows the box downward only.** The extra lines go
under the ports, so the top edge and the pins stay where they were: nothing
above the box is covered, and no wire has to move.
[#49](https://github.com/Agustin-Delgado/repath/pull/49)

**A wire no longer runs along the inside of a box's outline.** A block's
outline sits a couple of units off the grid, and the router treated the grid
line just inside it as open — so a wire routed past the box could run right
under its edge, drawn over the outline. That line is the box's now.
[#49](https://github.com/Agustin-Delgado/repath/pull/49)

## 19 September 2026 — The box stops growing

**A long name goes on more lines, and the box has a widest.** A box grew as
wide as whatever it was called, so a block with a sentence for a name was a
box the width of the sheet with its pins a long way from anything. The name
now wraps at twenty characters, on up to three lines under the ports, with an
ellipsis where a longer one is cut short; the whole name is still in the
parts list. A port name is at most twenty characters, since it is printed on
the pin's own line where there is no room to wrap it.
[#48](https://github.com/Agustin-Delgado/repath/pull/48)

## 19 September 2026 — Old drawings meet the wider box

**A drawing saved before the box grew opens with its wires on the pins.** The
box that fits its name was wider than the one every earlier drawing was drawn
to, so a link or a file from before opened with each block's wires ending
inside the box, where its narrower pins had been, and the box drawn over them.
Those wires are now brought out to the pins as the drawing arrives, blocks
inside blocks included, and the drawing is the drawing it was.
[#47](https://github.com/Agustin-Delgado/repath/pull/47)

**A shared link opens on the circuit.** Following a link used to open on an
empty stretch of sheet, with the circuit wherever its author had left it and
nothing to say which way to look; the same for a file. The view now goes to
whatever arrives whole, as it already did for an example.
[#47](https://github.com/Agustin-Delgado/repath/pull/47)

## 19 September 2026 — A box that fits its name

**A block's box grows to fit its name, and its port names stay inside when it
is turned.** "Frequency Divisor" on a box sized for CLK and OUT ran past both
edges, and once the box was turned round the port names ran out through the
edges too — the text stays upright, and its anchor had not turned with it.
The inspector's port list also no longer runs off the side of the panel.
[#46](https://github.com/Agustin-Delgado/repath/pull/46)

## 18 September 2026 — Moving things never rewires them

**Turning or dragging a part cannot join two nets any more.** Turning a boxed
block used to send its wires straight through a chip's row of pins — eight nets
became one, with nothing on the page to say so. The router now treats every pin
and every corner of every other wire as a wall rather than a cost; if it cannot
get there at all it draws one straight leg from pin to pin, which joins nothing
and is plainly waiting to be tidied. What the router cannot prevent — a pin
landing on a wire as a part turns, or grazing one as it is dragged past — is
caught afterwards: what was joined to what is compared before and after, and a
turn or a drop that would change it is put back with a notice saying what it
would have joined. Dropping a pin onto another pin or a wire's end, the join the
snap dot announced, goes through as before.
[#45](https://github.com/Agustin-Delgado/repath/pull/45)

**Deleting a probe takes its wire with it.** A wire that led only to the part
that is gone goes too, back to the last junction still doing something, so a
deletion never leaves a wire with an end in mid-air.
[#45](https://github.com/Agustin-Delgado/repath/pull/45)

## 18 September 2026 — Dots that stood still

**The current dots on a lamp no longer freeze for the rest of the run.** On a
counter with six LEDs, the first lamp's dots stood still while the second's
raced and then settled. A second into the run one lamp was lit and eleven
supply terminals were carrying the picoamp of leakage the solver always has,
so "full speed" was set to a picoamp, and the lit lamp was owed a billion
dot-spacings of travel it then paid off at exactly one spacing a frame — which
looks like nothing moving. Parts that carry nothing no longer get a vote on the
speed, and a wire can never be owed more than a fraction of a second of motion.
[#44](https://github.com/Agustin-Delgado/repath/pull/44)

## 16 September 2026 — Your own chips

**Box up a piece of the drawing and use it as a part.** Select the stage you
have just got working, press `B`, and it becomes one box with a pin for every
signal that crossed its edge. Place as many copies as you like from the new
**Blocks** section of the palette. Rename it, rename its pins, nest blocks inside
blocks; it goes into share links, saved files and the clipboard with the rest of
the drawing. The engine still sees every resistor and gate inside, so nothing
about the answer changes — only how much of it you have to look at.
[#40](https://github.com/Agustin-Delgado/repath/pull/40)

**Open a block and edit it on its own canvas.** Double-click a box (or **Edit
inside** in the inspector) and the screen becomes the inside of that block, with
the main drawing waiting behind a banner. Add parts, add or remove terminals —
the terminals are now little flags called ports that you draw and wire like any
other part — and every copy of the block picks up the change when you come back.
An output nobody has wired up yet still counts as an output, which is what a
decoder with a spare line needed. [#41](https://github.com/Agustin-Delgado/repath/pull/41)

**Going into a block takes the view with it.** Double-clicking used to leave you
staring at an empty corner of the page until you zoomed out. Now the view fits
the inside, and comes back to exactly where you were on the way out. Boxing up a
block whose ports crowded onto the same rows could also quietly join two of them
into one net; each port now keeps to its own.
[#42](https://github.com/Agustin-Delgado/repath/pull/42)

## 16 September 2026 — Groups, and symbols in your standard

**Group parts under a name.** Select a handful of parts, press `G`, and they get
a dashed frame with a label. Drag the label to move them together, double-click
it to rename, drag a part clear of the frame to take it out of the group, `U` to
dissolve the group. Groups travel in links, files and the clipboard.
[#37](https://github.com/Agustin-Delgado/repath/pull/37) ·
[#38](https://github.com/Agustin-Delgado/repath/pull/38) ·
[#39](https://github.com/Agustin-Delgado/repath/pull/39)

**Symbols drawn the way you learnt them.** A selector in the toolbar switches
every symbol between **ANSI** (zigzag resistors, shaped gates), **IEC** (boxes
with `&`, `≥1`, `=1`) and **GOST**. It is your setting, not the drawing's:
a link you share opens in whatever the reader prefers, and no pin moves, so
nothing about the wiring changes. Asked for in issue #26 by someone who could
not read their own circuit in the symbols we had.
[#35](https://github.com/Agustin-Delgado/repath/pull/35)

**Nudging a selection no longer shorts it out.** Moving a row of gates one cell
to the left could run their input wires along the whole row, through every other
pin, and join eight nets into one. A wire that cannot be re-routed in time now
keeps the shape it had, stretched to the new position.
[#36](https://github.com/Agustin-Delgado/repath/pull/36)

**Housekeeping.** The test suite moved to a private repository, mounted as a
submodule; a clone of the public repository still builds and type-checks, and the
contributing guide says what CI checks with and without it.
[#34](https://github.com/Agustin-Delgado/repath/pull/34)

## 14–15 September 2026 — Fast counters in real time

**A sixteen-stage counter now blinks its one-hertz LED once a second.** It used
to take twenty. The digital side of the engine now runs ahead of the analog
solver, so a ripple counter's thousands of gate events per second stop costing
the analog side a step each. Same drawing, same 4 s window: the engine kept 4.8%
of real time before, 100% after.
[#28](https://github.com/Agustin-Delgado/repath/pull/28)

**An LED on a fast net no longer drags the run down.** A net toggling faster
than the screen can show is averaged — the lamp glows at the brightness your eye
would see — and its edges are folded into a band on the scope, marked `busy`.
The four-lamp ripple counter example went from 17% of real time to 94%.
[#29](https://github.com/Agustin-Delgado/repath/pull/29)

**A long run stays fast.** After a minute of simulated time the sweep used to
slow down as its lanes filled with edges. Now the scope keeps only what it can
draw and looks things up instead of walking them.
[#30](https://github.com/Agustin-Delgado/repath/pull/30)

**A `1:1` speed, and a label that says what each speed means.** The speed
buttons were multiples of "a window every four seconds", which meant a 100 s
window ran 25× fast and a 5 ms window ran 800× slow, and nothing said so. `1:1`
is one simulated second per real second whatever the window; the panel now reads
`real time`, `25× real time`, `1/800 real time`.
[#31](https://github.com/Agustin-Delgado/repath/pull/31)

**The LEDs that stopped a counter.** An LED straight across a flip-flop's output
with no resistor clamped the node at 2 V, which the next stage read as "not a
High", and the counter stalled with the lamps glowing faintly. A logic input now
reads the node as it actually is, not the output that is trying to drive it — so
the same drawing behaves as it would on a bench (the LED burns out at 0.8 ms and
the counter carries on), and the compiler names the LED and suggests the
resistor. [#32](https://github.com/Agustin-Delgado/repath/pull/32)

**Right-click rotates.** A part, or the whole selection, or the part you are
about to place. And zooming the scope in at `1:1` no longer slows the sweep:
a 5 ms window went from keeping 45% of the clock to 99.9%.
[#33](https://github.com/Agustin-Delgado/repath/pull/33)

**The scope window holds still, and slow stages get measured.** Zoomed out on a
long run the trace used to jump every few frames as memory compacted; now the
window is the newest samples, steady. And a stage whose period is longer than
the sample memory — the top of a sixteen-stage counter — keeps a history of its
edges, so `measure` reports its 3.3 s period instead of nothing.
[#27](https://github.com/Agustin-Delgado/repath/pull/27)

## 12 September 2026 — Phones, arrow keys, and a scope you can turn

**Usable on a phone.** The drawing takes the whole screen, the palette and the
inspector slide in as drawers, and a row of buttons stands in for the keys. Two
fingers pan and zoom; one finger on empty space pans; a finger on a part drags
it, a finger on a pin draws a wire.
[#21](https://github.com/Agustin-Delgado/repath/pull/21)

**Arrow keys nudge the selection** one grid point, five with Shift. And dragging
a whole drawing — eight chips, 160 wires — went from half a second per frame to
sixteen milliseconds. [#22](https://github.com/Agustin-Delgado/repath/pull/22)

**A fast clock no longer locks the page.** Turning a clock up to 100 MHz used to
freeze the tab, because each frame waited for the engine to finish. Each frame
now gets a time budget; the sweep slows instead of the screen, and the indicator
says how much of the timebase is being kept. When the scope's memory cannot hold
the whole window, it says so in the corner instead of drawing a smear.
[#23](https://github.com/Agustin-Delgado/repath/pull/23)

**Frequency, period and duty for every logic lane** in the `measure` panel, and
`1/Δt` next to the cursors. On the counter: 5 kHz, 2.5 kHz, 1.25 kHz down the
chain, each at 50%. [#24](https://github.com/Agustin-Delgado/repath/pull/24)

**Wheel on the scope turns the timebase.** While running it changes the window
width without restarting the run (it used to wipe the trace); stopped, it zooms
about the pointer and a drag pans. Pinch does the same on a phone.
[#25](https://github.com/Agustin-Delgado/repath/pull/25)

**A Reset button** puts a run away: clock to zero, wires uncoloured, scope
empty, switches back where they are drawn.
[#20](https://github.com/Agustin-Delgado/repath/pull/20)

## 11 September 2026 — Pinouts checked against the datasheets

**Five chips had legs in the wrong place.** The CD4027 had its two halves
swapped; the 4000-series two-input gates, the 4002/4012, the 4023/4025 and the
74266 were written from memory and disagreed with their sheets. All corrected
against the manufacturers' documents, with a test pinning every leg that was
wrong. None of them computed anything different — but which leg does what is the
whole reason a chip is on the drawing.
[#18](https://github.com/Agustin-Delgado/repath/pull/18)

**A wire running along a chip's legs can now be clicked.** Tie J to K on a
flip-flop and the wire runs straight down the row of pins; every click used to
select the chip instead. A click now tests the chip's body, not its legs.
[#18](https://github.com/Agustin-Delgado/repath/pull/18)

**Junction dots stay visible during a run.** They were being painted under the
coloured wires. [#19](https://github.com/Agustin-Delgado/repath/pull/19)

## 2–4 September 2026 — The 74xx and 4000 families

**Real chips, with real pinouts.** Nobody builds with a loose NAND; they build
with a 7400, four of them in fourteen legs with VCC on 14 and GND on 7. A new
**Chips** section in the palette, drawn as DIP packages with the leg numbers
outside and the pin names inside, and the supply pins are pins — a chip you
forgot to power collects a warning like any unconnected pin.

- Eleven 74xx gates: 7400, 7402 (with its famous outputs-first pinout), 7404,
  7408, 7410, 7420, 7421, 7427, 7432, 7486, 74266.
  [#11](https://github.com/Agustin-Delgado/repath/pull/11)
- Eleven from the 4000 family, same gates on different legs, with VDD/VSS as
  their datasheets name them: 4001, 4002, 4011, 4012, 4023, 4025, 4069, 4070,
  4071, 4077, 4081. [#12](https://github.com/Agustin-Delgado/repath/pull/12)
- The four dual flip-flops — 7474, 4013, 7476 and the CD4027 that started the
  whole request — with a divide-by-two example.
  [#13](https://github.com/Agustin-Delgado/repath/pull/13) (the flip-flop first
  needed a preset pin, [#10](https://github.com/Agustin-Delgado/repath/pull/10))
- Chips that decide rather than compute: the 74138 decoder, the 74157 mux and
  the 4511 BCD-to-seven-segment driver, with a `bcd-display` example that reads
  **5**. [#14](https://github.com/Agustin-Delgado/repath/pull/14)
- The 7447 (the 4511 for common-anode digits, ripple blanking included), the
  74151 8-to-1 mux and the 74161 synchronous counter.
  [#15](https://github.com/Agustin-Delgado/repath/pull/15)
- The 7490 decade counter, which clocks on the falling edge and has its supply
  on pins 5 and 10 — not the corners.
  [#16](https://github.com/Agustin-Delgado/repath/pull/16)

Thirty-four chips in all. **The palette scrolls smoothly again** with them in
it: their fine print is skipped at icon size, and the icons finally show the
whole package rather than a clipped sliver.
[#17](https://github.com/Agustin-Delgado/repath/pull/17)

## 30–31 August 2026 — Flip-flops, a digit, and a site that deploys itself

**Flip-flop examples.** `flip-flop` (a D flip-flop with a toggle and a clock —
move the input mid-run and nothing happens until the next edge, which is the
lesson) and `ripple-counter` (four stages counting 0 to 15 on lamps).
[#1](https://github.com/Agustin-Delgado/repath/pull/1). Then `d-latch` and
`master-slave`, built from bare NAND gates, because the point is that a
flip-flop is not a part but a feedback loop.
[#6](https://github.com/Agustin-Delgado/repath/pull/6)

**A seven-segment display.** Eight LEDs in a package that spells a number,
common cathode or common anode as the datasheet says, with the current in each
bar shown separately. [#8](https://github.com/Agustin-Delgado/repath/pull/8) ·
[#9](https://github.com/Agustin-Delgado/repath/pull/9)

**Production deploys itself** when CI goes green on `main`, publishing the exact
build the tests ran against — the two flip-flop examples had sat merged and
green for a day without reaching the site.
[#4](https://github.com/Agustin-Delgado/repath/pull/4) ·
[#5](https://github.com/Agustin-Delgado/repath/pull/5) ·
[#7](https://github.com/Agustin-Delgado/repath/pull/7). The Rust toolchain is
pinned so a new compiler release cannot turn the repository red on its own.
[#2](https://github.com/Agustin-Delgado/repath/pull/2) ·
[#3](https://github.com/Agustin-Delgado/repath/pull/3)

## 28 August 2026 — Adders

Three adder examples with one rule: every output drives something and every
input is set by hand. `half-adder`, `adder-4bit` (ripple carry with propagate and
generate), and the `full-adder` that was already there now takes its inputs
from logic toggles.
[`a37b431`](https://github.com/Agustin-Delgado/repath/commit/a37b431). And a
fix for the lamps that sat at half brightness for a second after you flipped an
input mid-run.
[`a153301`](https://github.com/Agustin-Delgado/repath/commit/a153301)

## 14–15 August 2026 — A timeline that is an oscilloscope

**Click a switch mid-run and the waveform shows the step.** A click used to be
written as the switch's resting position and the whole run re-solved from zero,
so the trace came out flat at the new level. Now a click is an event at the
instant you made it.
[`4d5b66b`](https://github.com/Agustin-Delgado/repath/commit/4d5b66b)

**The timeline stopped being a video.** Time only goes forward: each frame asks
the engine for the next stretch and the engine carries on from where it was,
capacitor charges and flip-flop states intact. Nothing is recalculated, so
nothing repeats. [`fb44fae`](https://github.com/Agustin-Delgado/repath/commit/fb44fae)

**A transistor's current leaves by three legs.** The gate charge of a CMOS
inverter was drawn as coming out of the supply and arriving nowhere.
[`5dff112`](https://github.com/Agustin-Delgado/repath/commit/5dff112)

A run of fixes to the moving dots and readings from the reports that followed:
the dots no longer ring at the integrator's step rather than the circuit's
[`bb972be`](https://github.com/Agustin-Delgado/repath/commit/bb972be), they
follow the charge that moved rather than the instant the frame landed on
[`83374b5`](https://github.com/Agustin-Delgado/repath/commit/83374b5), a logic
edge happens when it happens rather than at the end of a step
[`31a3d38`](https://github.com/Agustin-Delgado/repath/commit/31a3d38), a
current reading cannot survive across a contact that has opened
[`3bd7e8b`](https://github.com/Agustin-Delgado/repath/commit/3bd7e8b), and a
reading belongs to the instant it was taken, not to wherever the playhead is
now [`16df6fa`](https://github.com/Agustin-Delgado/repath/commit/16df6fa).

Also: a pasted manufacturer `.model` card keeps the bulk resistance it used
to drop [`25f5d41`](https://github.com/Agustin-Delgado/repath/commit/25f5d41), a probe
survives saving and reloading
[`664152c`](https://github.com/Agustin-Delgado/repath/commit/664152c), an
imported subcircuit shows its current on the wires
[`f78272a`](https://github.com/Agustin-Delgado/repath/commit/f78272a), any net
can be chosen for the scope whether or not a wire hangs off it
[`49a83b7`](https://github.com/Agustin-Delgado/repath/commit/49a83b7), a
MOSFET's threshold drifts with temperature like the datasheet says
[`576e8e6`](https://github.com/Agustin-Delgado/repath/commit/576e8e6), and
every reactive element now asks the step controller for the resolution it needs
[`f45311f`](https://github.com/Agustin-Delgado/repath/commit/f45311f).

## 13 August 2026 — Switches, and somewhere to try it

**A public site.** [repath-lake.vercel.app](https://repath-lake.vercel.app):
nothing to install.
[`5e17ec9`](https://github.com/Agustin-Delgado/repath/commit/5e17ec9)

**A switch you can click** while the run is going, drawn in whatever position
the run has it, and a **logic toggle** that gives a gate a clean High or Low
without a pull-down resistor.
[`3630e17`](https://github.com/Agustin-Delgado/repath/commit/3630e17) ·
[`0120d76`](https://github.com/Agustin-Delgado/repath/commit/0120d76) ·
[`312512b`](https://github.com/Agustin-Delgado/repath/commit/312512b)

**A supply terminal counts as a reference.** A 5 V rail through two switches
into a NAND used to be refused for "no ground"; the supply's other end is the
ground, so the drawing was complete all along.
[`0243539`](https://github.com/Agustin-Delgado/repath/commit/0243539)

**Gates with three and four inputs**, because a three-input AND is a real part
and chaining two-input ones costs a propagation delay that changes the answer.
[`0ba8a9f`](https://github.com/Agustin-Delgado/repath/commit/0ba8a9f)

**The app opens on an empty sheet**, not on somebody else's circuit.
[`335dbb4`](https://github.com/Agustin-Delgado/repath/commit/335dbb4)

## 4 August 2026 — A scope with knobs, and parts you can buy

**Probes.** Drop one on a wire to measure from there, named after what you are
trying to find out. And nets are named after what is attached to them, so a
trace is called `V1.+ · R1.a` rather than `n1`, and pointing at one in the
list lights that net up on the drawing.
[`7077845`](https://github.com/Agustin-Delgado/repath/commit/7077845) ·
[`17fa25d`](https://github.com/Agustin-Delgado/repath/commit/17fa25d)

**A scope you can turn.** Each trace on its own scale, slid clear of the others;
cursors to measure against; and the numbers you would otherwise read by eye —
peak-to-peak, mean, true RMS, frequency, duty, rise time, overshoot — in a
panel. [`31abee2`](https://github.com/Agustin-Delgado/repath/commit/31abee2) ·
[`4682dee`](https://github.com/Agustin-Delgado/repath/commit/4682dee) ·
[`6e2170f`](https://github.com/Agustin-Delgado/repath/commit/6e2170f)

**Parts that are the part you are going to buy.** Paste a manufacturer's
`.model` card onto a diode or transistor, or a `.subckt` for an op-amp, and it
becomes that part — with the vendor's input impedance, output resistance and
pole, so a stage runs out of gain where the real one does.
[`91da75f`](https://github.com/Agustin-Delgado/repath/commit/91da75f) ·
[`ae74266`](https://github.com/Agustin-Delgado/repath/commit/ae74266)

**An op-amp that runs out of bandwidth and slew rate**, instead of an ideal that
made every op-amp circuit work better than the bench.
[`97c8089`](https://github.com/Agustin-Delgado/repath/commit/97c8089). A diode
with bulk resistance, so a rectifier's curve bends away from the exponential at
an amp. [`642f627`](https://github.com/Agustin-Delgado/repath/commit/642f627).
One diode part covering silicon, Schottky, germanium and zener, since they are
one equation with different numbers.
[`746f019`](https://github.com/Agustin-Delgado/repath/commit/746f019)

**Temperature.** One setting for the drawing, beside the run length, reaching
every device that has an opinion — does it still work in a cold car?
[`227bd42`](https://github.com/Agustin-Delgado/repath/commit/227bd42)

**Tolerances.** A 1% resistor is a 1% resistor; run the circuit with the parts
you are going to be sent rather than the ones on the label, and see where every
sample went. [`c536ff5`](https://github.com/Agustin-Delgado/repath/commit/c536ff5) ·
[`837152b`](https://github.com/Agustin-Delgado/repath/commit/837152b)

## 3 August 2026 — Parts that fail, and models worth checking against

**An LED driven past its rating burns out during the run**, not after it, so the
waveforms downstream describe the circuit that would actually exist.
[`a27ecbb`](https://github.com/Agustin-Delgado/repath/commit/a27ecbb) ·
[`9108579`](https://github.com/Agustin-Delgado/repath/commit/9108579)

**Transistors with an Early voltage** (a stage into a high impedance no longer
amplifies without limit), **junction and gate charge** (an amplifier no longer
keeps its gain to infinite frequency), and a diode that stores charge and takes
time to turn off. [`aaae808`](https://github.com/Agustin-Delgado/repath/commit/aaae808) ·
[`a9c5968`](https://github.com/Agustin-Delgado/repath/commit/a9c5968) ·
[`8f1eb74`](https://github.com/Agustin-Delgado/repath/commit/8f1eb74)

**Current arrows mean what they draw**, and a branch carrying one amp reads
`1.00 A`, not `1.00e+3 mA`.
[`5616056`](https://github.com/Agustin-Delgado/repath/commit/5616056)

**A value applies when you stop typing**, not when you press Enter.
[`c293476`](https://github.com/Agustin-Delgado/repath/commit/c293476)

**Two parts placed pin to pin leave a wire behind when you pull them apart**,
instead of disconnecting in silence.
[`2d31ee7`](https://github.com/Agustin-Delgado/repath/commit/2d31ee7)

## 2 August 2026 — Wires that behave

A day of reports about wires, each fixed the same day: a wire goes straight when
straight is available
[`d7055be`](https://github.com/Agustin-Delgado/repath/commit/d7055be), the first
drag settles rather than the second
[`b2d999a`](https://github.com/Agustin-Delgado/repath/commit/b2d999a), a wire
leaves a terminal the way it points
[`a791fa1`](https://github.com/Agustin-Delgado/repath/commit/a791fa1), a wire
that would end in mid-air is refused
[`b7881ed`](https://github.com/Agustin-Delgado/repath/commit/b7881ed), a wire
that ends up running along another is cut back
[`001c30e`](https://github.com/Agustin-Delgado/repath/commit/001c30e), a wire
splits where another one ends on it
[`ef28f52`](https://github.com/Agustin-Delgado/repath/commit/ef28f52), the
circuit no longer comes apart when things move
[`be994cc`](https://github.com/Agustin-Delgado/repath/commit/be994cc), only the
thing you dragged moves
[`65252be`](https://github.com/Agustin-Delgado/repath/commit/65252be), and a
junction stays standing when a pin walks away from it
[`43b08a0`](https://github.com/Agustin-Delgado/repath/commit/43b08a0).

**The wire mode is gone**: dragging off a pin draws a wire, so a mode that only
duplicated that gesture was a mode worth removing.
[`7e39c60`](https://github.com/Agustin-Delgado/repath/commit/7e39c60)

**Edit a value as a number and a scale.** Arrow keys step the number, Shift for
ten at a time, Alt for a tenth; the prefix is its own control.
[`ccb41ac`](https://github.com/Agustin-Delgado/repath/commit/ccb41ac)

**Simulate when asked, then keep up.** Nothing runs on load; press Run once and
the results follow every change to the circuit from then on.
[`dfe7051`](https://github.com/Agustin-Delgado/repath/commit/dfe7051)

Labels sit against their own symbol rather than floating at the height of the
tallest part in the catalogue.
[`8ba05d9`](https://github.com/Agustin-Delgado/repath/commit/8ba05d9)

## 1 August 2026 — The first day

A mixed-signal circuit simulator in the browser: a Rust engine compiled to
WebAssembly, a Svelte front end, nothing sent to any server.
[`ea0d5a7`](https://github.com/Agustin-Delgado/repath/commit/ea0d5a7)

By the end of the day it had a proper canvas with snapping and hit testing
[`da4850d`](https://github.com/Agustin-Delgado/repath/commit/da4850d), wires
coloured by voltage and current animated along them
[`f7594a9`](https://github.com/Agustin-Delgado/repath/commit/f7594a9), AC
analysis with Bode plots
[`b224fff`](https://github.com/Agustin-Delgado/repath/commit/b224fff), wires
that are routed connections rather than loose segments, so dragging a part keeps
it wired [`3127749`](https://github.com/Agustin-Delgado/repath/commit/3127749)
· [`8a608c0`](https://github.com/Agustin-Delgado/repath/commit/8a608c0), a
delete that heals the wire through a two-pin part and rotation that orbits
the selection's centre
[`2e37d00`](https://github.com/Agustin-Delgado/repath/commit/2e37d00), and an
Escape that actually cancels a drag
[`5c3c4e1`](https://github.com/Agustin-Delgado/repath/commit/5c3c4e1).
