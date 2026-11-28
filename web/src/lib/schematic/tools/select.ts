/**
 * Select, move, marquee — and start a wire from a pin.
 *
 * That last one matters more than it sounds. Having to switch tools between
 * dropping a component and connecting it is most of what made adding something
 * to a circuit feel like work: you place a resistor, and the obvious next
 * gesture is to drag from its pin to whatever it should join. So that gesture
 * does exactly that, and the tool switch stops being something you have to
 * remember.
 *
 * Moving keeps connections. Wire ends stuck to a component's pins travel with
 * it and re-route, rather than being left behind holding nothing.
 */

import {
	distanceToSegment,
	rectFromPoints,
	snapPoint,
	type EditorPointer,
	type EditorWheel,
	type Painter,
	type Rect,
	type SnapTarget,
	type Tool,
	type ToolContext,
	type Vec2
} from '$lib/canvas';
import { app } from '$lib/state.svelte';
import { currentTheme, editableValue, labelAt } from '../draw';
import { knobOf, OPERABLE, wireSegments, type Instance, type LabelSlot, type Point } from '../model';
import { dragTo, rangeOf, wheelTo } from '$lib/ui/knob/knob';
import { elbow, fallback, lastResort, previewRouter, routeWire } from '../route';
import { groupLabelAt } from '../groups';
import { blockOf } from '../model';
import type { SchematicItem } from '../scene';
import { connectsAt, drawSnapHint, netAt } from './shared';

/**
 * `turn` is a knob being dragged during a run, and `still` a press on a part
 * a run does not let move: it selects, and a drag from it goes nowhere.
 */
type Mode = 'idle' | 'move' | 'marquee' | 'wire' | 'label' | 'operate' | 'turn' | 'still';

/** The knob of a part, as a key and a range, or null for a part with none. */
function knobFor(part: Instance | undefined): { key: string; range: ReturnType<typeof rangeOf> } | null {
	const param = part && knobOf(part);
	return param ? { key: param.key, range: rangeOf(param.min, param.max) } : null;
}

/** Milliseconds of stillness after which a roll of the wheel is a new turn, and a new undo step. */
const NEW_TURN_MS = 400;

/** How close to a pin the cursor has to be for a drag to mean "start a wire". */
const PIN_REACH = 1.1;

/**
 * The same, for a part that is already selected.
 *
 * Tighter rather than nothing at all. A selected part is also the thing you are
 * about to move, and a small symbol has most of its body inside the ordinary
 * reach — a ground is twenty units tall with its pin on the top edge — so at the
 * full reach it could never be dragged. Refusing the pin outright fixed that at
 * the price of making a selected component impossible to wire from, which is the
 * worse trade: the part you have just placed is the one still selected, and
 * connecting it is the very next thing anyone does.
 *
 * At this reach the terminal itself starts a wire and the rest of the symbol
 * moves it, which is what the two look like.
 */
const SELECTED_PIN_REACH = 0.5;

/**
 * Explored-cell cap for a route computed mid-drag.
 *
 * Enough for any route on a page-sized schematic — a normal one explores a few
 * hundred cells — while bounding the pathological case to something that fits in
 * a frame. Beyond it the route falls back to an elbow.
 */
const DRAG_EFFORT = 4000;

/** Milliseconds of routing a single drag frame may spend across all its wires. */
const FRAME_ROUTING_MS = 8;

/**
 * Whether a press adds to the selection rather than replacing it.
 *
 * Shift is the convention here; Ctrl (Cmd on a Mac) is the one every file
 * browser and most drawing tools use, and a hand that reaches for it should get
 * the same thing. Shift alone still means hand-routing while a wire is drawn,
 * which is why the two are not simply aliases of each other everywhere.
 */
function extending(pointer: EditorPointer): boolean {
	return pointer.shift || pointer.ctrl || pointer.meta;
}

export function createSelectTool(): Tool {
	let mode: Mode = 'idle';
	let marquee: Rect | null = null;
	/** Where the drag started, in world units. Offsets are measured from here. */
	let origin: Vec2 = { x: 0, y: 0 };
	let moved = false;
	let pressedId: string | null = null;
	let pressedWasSelected = false;
	/** Which leg of a wire the press landed on, when the press was on a wire. */
	let pressedSegment: { wireId: string; index: number } | null = null;
	/** Pin pairs the current offset would join, for the overlay to show. */
	let pendingJoin: Vec2 | null = null;

	/** Pin under the cursor, if any — the thing a drag would wire from. */
	let hoveredPin: SnapTarget | null = null;
	/** In-flight wire started by dragging off a pin or an existing wire. */
	let wireFrom: Point | null = null;
	/** Shift was held: skip the router and draw the plain elbow. */
	let handRouted = false;
	/** The new wire's route, kept while its ends stay put; started afresh with each wire. */
	let routed = previewRouter();
	let wireTo: SnapTarget | null = null;
	/** The label being dragged, and where it had been dragged to before this drag. */
	let draggedLabel: { id: string; slot: LabelSlot; from: Point } | null = null;
	/** The knob being turned by a drag: where it was and where the press was, in screen pixels. */
	let turning: {
		id: string;
		key: string;
		range: ReturnType<typeof rangeOf>;
		from: number;
		y: number;
		first: boolean;
	} | null = null;
	/** When the wheel last turned a knob, and which. */
	let rolled: { id: string; at: number } | null = null;

	/**
	 * A press while a run locks the drawing. A knob is turned, a switch or a
	 * button worked, anything else only selected; a press on nothing still
	 * draws a marquee, since choosing what to read is not an edit.
	 */
	function runPress(pointer: EditorPointer, ctx: ToolContext): void {
		const item = ctx.scene.top(pointer.world, ctx.tolerance);
		if (!item) {
			pressedId = null;
			if (!extending(pointer)) app.selection = [];
			mode = 'marquee';
			marquee = rectFromPoints(pointer.world, pointer.world);
			ctx.invalidate('schematic', 'overlay');
			return;
		}
		pressedId = item.id;
		if (extending(pointer)) {
			app.selection = app.selection.includes(item.id)
				? app.selection.filter((id) => id !== item.id)
				: [...app.selection, item.id];
			mode = 'still';
			ctx.invalidate('schematic', 'overlay');
			return;
		}
		app.selection = [item.id];
		const part = app.schematic.instances.find((i) => i.id === item.id);
		const knob = knobFor(part);
		if (part && knob) {
			const from = Number(part.params[knob.key]);
			turning = { id: part.id, ...knob, from, y: pointer.screen.y, first: true };
			mode = 'turn';
			ctx.setCursor('ns-resize');
		} else if (part && OPERABLE.has(part.kind)) {
			if (part.kind === 'pushbutton') app.pressButton(item.id);
			mode = 'operate';
		} else {
			mode = 'still';
		}
		ctx.invalidate('schematic', 'overlay');
	}

	/** What the cursor says over the drawing while a run locks it. */
	function runCursor(pointer: EditorPointer, ctx: ToolContext): string {
		const item = ctx.scene.top(pointer.world, ctx.tolerance);
		if (!item) return 'default';
		const part = app.schematic.instances.find((i) => i.id === item.id);
		if (knobFor(part)) return 'ns-resize';
		return part && OPERABLE.has(part.kind) ? 'pointer' : 'default';
	}

	/**
	 * The leg of a wire nearest the cursor.
	 *
	 * Dragging edits *that* leg rather than sliding the whole wire. For a straight
	 * two-point wire the leg is the wire, so the familiar behaviour is the
	 * degenerate case — which means a wire with corners becomes reshapeable
	 * without any new gesture to discover.
	 */
	function segmentUnder(id: string, at: Vec2): { wireId: string; index: number } | null {
		const wire = app.schematic.wires.find((w) => w.id === id);
		if (!wire) return null;
		let best: { wireId: string; index: number } | null = null;
		let closest = Infinity;
		for (const segment of wireSegments(wire)) {
			const d = distanceToSegment(at, segment.a, segment.b);
			if (d < closest) {
				closest = d;
				best = { wireId: id, index: segment.index };
			}
		}
		return best;
	}

	function pinUnder(pointer: EditorPointer, ctx: ToolContext): SnapTarget | null {
		const found = ctx.snap.nearestPoint(pointer.world, ctx.tolerance * PIN_REACH);
		if (!found || found.kind !== 'pin') return null;
		if (found.ownerId && app.selection.includes(found.ownerId)) {
			const near = ctx.snap.nearestPoint(pointer.world, ctx.tolerance * SELECTED_PIN_REACH);
			if (!near || near.kind !== 'pin' || near.label !== found.label) return null;
		}
		return found;
	}

	/**
	 * The path a new wire would take. Shift falls back to a plain elbow, for when
	 * the router's idea of tidy is not yours.
	 */
	function wirePath(to: Point, ctx: ToolContext): Point[] {
		if (!wireFrom) return [];
		if (handRouted) return elbow(wireFrom, to);
		return routed(app.schematic, wireFrom, to, ctx.gridSize);
	}

	/**
	 * The offset a drag should actually apply.
	 *
	 * If the raw offset would bring a moving pin near a stationary one, it is
	 * nudged so they land on top of each other exactly. Dragging a part until it
	 * touches another is how people connect two things without a wire, and it has
	 * to snap or it never quite lines up.
	 */
	function joinAdjusted(raw: Vec2, ctx: ToolContext): { dx: number; dy: number } {
		const moving = new Set(app.selection);
		let best: { dx: number; dy: number; distance: number } | null = null;
		// The offset is quantised to the grid before it gets here, so the nearest a
		// drag can come without landing exactly is one whole grid step. A radius
		// smaller than that can only ever catch the case that needed no help, which
		// is why this used to look like it did nothing at all.
		const radius = Math.max(ctx.tolerance * 1.2, ctx.gridSize * 1.6);

		for (const pin of app.movingPinsAt(raw.x, raw.y)) {
			const target = ctx.snap.nearestPoint(pin, radius, (p) =>
				p.kind !== 'pin' || (p.ownerId !== undefined && moving.has(p.ownerId))
			);
			if (!target) continue;
			const distance = Math.hypot(target.x - pin.x, target.y - pin.y);
			if (!best || distance < best.distance) {
				best = { dx: raw.x + (target.x - pin.x), dy: raw.y + (target.y - pin.y), distance };
			}
		}

		if (!best) {
			pendingJoin = null;
			return { dx: raw.x, dy: raw.y };
		}
		// Remember where the join will happen so the overlay can point at it.
		const joined = app.movingPinsAt(best.dx, best.dy);
		pendingJoin = joined.length > 0 ? joined[0] : null;
		for (const pin of joined) {
			const target = ctx.snap.nearestPoint(pin, 0.5, (p) =>
				p.kind !== 'pin' || (p.ownerId !== undefined && moving.has(p.ownerId))
			);
			if (target) {
				pendingJoin = { x: target.x, y: target.y };
				break;
			}
		}
		return { dx: best.dx, dy: best.dy };
	}

	/** Routing used both while dragging and on release — there is only one. */
	function routeDragged(ctx: ToolContext) {
		// A hard backstop on the frame, for the case the per-route cap does not
		// cover: dragging a part with a dozen wires on a crowded page. Past it the
		// remaining wires take the plain elbow, which is instant. Releasing does not
		// re-route — `endMove` keeps the geometry the last frame produced — so this
		// cannot make the committed shape differ from the previewed one.
		const deadline = performance.now() + FRAME_ROUTING_MS;
		return (from: Point, to: Point, settling: ReadonlySet<string>, prefer?: readonly Point[]) => {
			if (performance.now() > deadline) {
				return (
					fallback(app.schematic, from, to, { grid: ctx.gridSize, prefer, ignoreWires: settling }) ??
					lastResort(from, to)
				);
			}
			return routeWire(app.schematic, from, to, {
				grid: ctx.gridSize,
				// What the wire looked like before this drag. Leaving it costs, which
				// is how a shape someone arranged on purpose survives a move without a
				// separate rule saying when to keep it.
				prefer,
				// The parts on the move stay obstacles, contrary to what one might
				// expect. Exempting them was meant to stop a route detouring around
				// the pin it is heading for — but obstacle boxes are inset by half a
				// cell precisely so a pin is always reachable without paying the body
				// cost, so there was nothing to protect against. What the exemption
				// did instead was let a wire chasing a part's pin drive straight
				// through the middle of that part to reach it.
				ignoreWires: settling,
				// Deliberately below the default. A drag routes every frame, and a
				// bound that depends only on the geometry keeps each frame's result
				// identical to the last — a time-based one would let the same shape
				// flicker between routed and fallback as the machine breathes.
				effort: DRAG_EFFORT
			});
		};
	}

	/** Drop the gesture in flight, putting back whatever it had started to move. */
	function abandon(ctx: ToolContext): boolean {
		if (mode === 'idle') return false;
		if (mode === 'move') app.cancelMove();
		// Escape mid-drag puts the label back where the drag found it.
		if (mode === 'label' && draggedLabel && moved) {
			app.moveLabel(draggedLabel.id, draggedLabel.slot, draggedLabel.from, false);
		}
		draggedLabel = null;
		turning = null;
		mode = 'idle';
		marquee = null;
		wireFrom = null;
		wireTo = null;
		pressedId = null;
		pressedSegment = null;
		pendingJoin = null;
		moved = false;
		ctx.setCursor('default');
		ctx.invalidate();
		return true;
	}

	return {
		name: 'select',
		cursor: 'default',

		cancel(ctx) {
			abandon(ctx);
		},

		deactivate(ctx) {
			// Switching tools with the pointer still down: settle the drag where it
			// is rather than walking away from it. The geometry on screen is already
			// final, so committing is what the user last saw — and leaving the
			// snapshot held would strand it, since no pointer-up is coming.
			if (mode === 'move') app.endMove();
			draggedLabel = null;
			mode = 'idle';
			marquee = null;
			pressedId = null;
			pressedSegment = null;
			pendingJoin = null;
			hoveredPin = null;
			wireFrom = null;
			if (app.hoverNet !== null) {
				app.hoverNet = null;
				ctx.invalidate('schematic');
			}
		},

		pointerDown(pointer, ctx) {
			// The right button turns a part: the one under the pointer, along with
			// the rest of the selection if it is part of one, or the selection as
			// it stands if the press lands on nothing. The same turn as R, for a
			// hand that is already on the mouse.
			if (pointer.button === 2) {
				if (mode !== 'idle') return;
				const under = ctx.scene.top(pointer.world, ctx.tolerance);
				if (under?.kind === 'instance' && !app.selection.includes(under.id)) {
					app.selection = [under.id];
				}
				if (app.selection.length === 0) return;
				app.rotateSelection();
				ctx.invalidate();
				return;
			}
			if (pointer.button !== 0) return;

			if (app.locked) {
				runPress(pointer, ctx);
				return;
			}

			// A pin under the cursor means the gesture is a connection, not a move.
			const pin = pinUnder(pointer, ctx);
			if (pin) {
				mode = 'wire';
				wireFrom = { x: pin.x, y: pin.y };
				wireTo = pin;
				handRouted = pointer.shift;
				routed = previewRouter();
				ctx.invalidate('overlay');
				return;
			}

			// A group's name is its handle. Pressing it takes the group — all of
			// its parts and the wires between them — and dragging from it moves
			// them; a double click on it is a rename. A part is only ever picked
			// on its own, so a group is never in the way of editing what is in it.
			const label = groupLabelAt(
				app.schematic,
				pointer.screen,
				(world) => ctx.viewport.toScreen(world),
				ctx.viewport.scale
			);
			if (label) {
				const whole = app.withGroups(label.members);
				if (pointer.detail >= 2) {
					app.selection = whole;
					app.renamingGroup = label.id;
					// The box that opens takes the focus; the press's own default
					// action would take it straight back and close the box unchanged.
					pointer.native.preventDefault();
					ctx.invalidate('schematic');
					return;
				}
				const wasSelected = whole.every((id) => app.selection.includes(id));
				if (extending(pointer)) {
					const leaving = new Set(whole);
					app.selection = wasSelected
						? app.selection.filter((id) => !leaving.has(id))
						: [...new Set([...app.selection, ...whole])];
				} else if (!wasSelected) {
					app.selection = whole;
				}
				pressedId = null;
				pressedSegment = null;
				mode = 'move';
				origin = snapPoint(pointer.world, ctx.gridSize);
				moved = false;
				pendingJoin = null;
				app.beginMove();
				ctx.setCursor('grabbing');
				ctx.invalidate('schematic', 'overlay');
				return;
			}

			// A part's name and value are handles of their own: dragged, they move
			// and the part stays; double-clicked, they are typed over where they are.
			const printed = labelAt(
				app.schematic,
				pointer.screen,
				(world) => ctx.viewport.toScreen(world),
				ctx.viewport.scale
			);
			if (printed && !extending(pointer)) {
				const { instance, label } = printed;
				if (!app.selection.includes(instance.id)) app.selection = [instance.id];
				if (pointer.detail >= 2 && (label.slot === 'name' || editableValue(instance))) {
					app.editingLabel = { id: instance.id, slot: label.slot };
					// As for a group's name: the box that opens takes the focus.
					pointer.native.preventDefault();
					ctx.invalidate('schematic');
					return;
				}
				const from = instance.labels?.[label.slot] ?? { x: 0, y: 0 };
				draggedLabel = { id: instance.id, slot: label.slot, from: { ...from } };
				mode = 'label';
				origin = pointer.world;
				moved = false;
				ctx.setCursor('grabbing');
				ctx.invalidate('schematic', 'overlay');
				return;
			}

			const item = ctx.scene.top(pointer.world, ctx.tolerance);

			// Pressing a wire used to be ambiguous — a click to select it, or the
			// start of a branch off it — resolved by watching what the pointer did
			// next. It reads as a wire that runs away when you try to move it, which
			// is the opposite of what dragging anything else does. Branching now has
			// a tool of its own; here, a wire is a wire.

			if (item) {
				// A double click on a box goes inside it: the box is the one part
				// whose insides are a drawing, and this is how a drawing is opened.
				if (pointer.detail >= 2) {
					const part = app.schematic.instances.find((i) => i.id === item.id);
					const block = part && blockOf(app.schematic, part.kind);
					if (block) {
						pointer.native.preventDefault?.();
						app.enterBlock(block.id);
						ctx.invalidate();
						return;
					}
				}
				pressedId = item.id;
				pressedWasSelected = app.selection.includes(item.id);

				if (extending(pointer)) {
					app.selection = pressedWasSelected
						? app.selection.filter((id) => id !== item.id)
						: [...app.selection, item.id];
				} else if (!pressedWasSelected) {
					app.selection = [item.id];
				}
				// While a run is going, a switch, toggle or button under the pointer is
				// worked rather than picked up: a hand on a running circuit flips it,
				// and a part that slid a grid square as it was clicked is the confusion
				// this avoids. A push-button goes down with the pointer and comes up in
				// `pointerUp`; the rest operate on the release.
				const part = app.schematic.instances.find((i) => i.id === item.id);
				if (!extending(pointer) && app.operating && part && OPERABLE.has(part.kind)) {
					if (part.kind === 'pushbutton') app.pressButton(item.id);
					mode = 'operate';
					ctx.invalidate('schematic', 'overlay');
					return;
				}

				mode = 'move';
				// Only when the wire is the whole selection: dragging a group that
				// happens to contain wires should translate it, not reshape one leg.
				pressedSegment =
					app.selection.length === 1 && app.selection[0] === item.id
						? segmentUnder(item.id, pointer.world)
						: null;
				origin = snapPoint(pointer.world, ctx.gridSize);
				moved = false;
				pendingJoin = null;
				app.beginMove();
				ctx.setCursor('grabbing');
			} else {
				pressedId = null;
				if (!extending(pointer)) app.selection = [];
				mode = 'marquee';
				marquee = rectFromPoints(pointer.world, pointer.world);
			}
			ctx.invalidate('schematic', 'overlay');
		},

		pointerMove(pointer, ctx) {
			if (mode === 'turn' && turning) {
				const value = dragTo(turning.from, pointer.screen.y - turning.y, turning.range, pointer.shift);
				if (app.turn(turning.id, turning.key, value, turning.first) === null) turning.first = false;
				ctx.invalidate('schematic');
				return;
			}

			if (mode === 'still') {
				// Dragging a part the run holds in place: it stays, and says so once.
				if (pointer.dragging && !moved) {
					moved = true;
					app.refuse();
					ctx.setCursor('not-allowed');
				}
				return;
			}

			if (mode === 'wire') {
				handRouted = pointer.shift;
				wireTo = ctx.snap.resolve(pointer.world, ctx.tolerance * 1.4, ctx.gridSize);
				ctx.invalidate('overlay');
				return;
			}

			if (mode === 'move') {
				const now = snapPoint(pointer.world, ctx.gridSize);
				const raw = { x: now.x - origin.x, y: now.y - origin.y };
				if (pressedSegment) {
					// Reshaping one wire: no join snapping, since no pin is travelling.
					if (raw.x || raw.y) moved = true;
					app.applySegmentMove(pressedSegment.wireId, pressedSegment.index, raw.x, raw.y);
					ctx.invalidate('schematic', 'overlay');
					return;
				}
				const offset = joinAdjusted(raw, ctx);
				if (offset.dx || offset.dy) moved = true;
				// Recomputed from the snapshot with the real router, so what is on
				// screen mid-drag is exactly what releasing will leave behind.
				app.applyMove(offset.dx, offset.dy, routeDragged(ctx));
				ctx.invalidate('schematic', 'overlay');
				return;
			}

			if (mode === 'label' && draggedLabel) {
				// Free rather than on the grid: a label is placed by eye, clear of
				// whatever it would otherwise sit on, and the grid is coarser than that.
				const offset = {
					x: Math.round(draggedLabel.from.x + pointer.world.x - origin.x),
					y: Math.round(draggedLabel.from.y + pointer.world.y - origin.y)
				};
				app.moveLabel(draggedLabel.id, draggedLabel.slot, offset, !moved);
				moved = true;
				ctx.invalidate('schematic');
				return;
			}

			if (mode === 'marquee') {
				marquee = rectFromPoints(pointer.origin, pointer.world);
				ctx.invalidate('overlay');
				return;
			}

			// Idle while a run locks the drawing: nothing to wire from, nothing to grab.
			if (app.locked) {
				if (hoveredPin) ctx.invalidate('overlay');
				hoveredPin = null;
				const net = netAt(pointer.world, ctx);
				if (net !== app.hoverNet) {
					app.hoverNet = net;
					ctx.invalidate('schematic');
				}
				ctx.setCursor(runCursor(pointer, ctx));
				return;
			}

			// Idle: track what the cursor is over.
			const pin = pinUnder(pointer, ctx);
			const pinChanged = (pin?.label ?? null) !== (hoveredPin?.label ?? null);
			hoveredPin = pin;

			const net = netAt(pointer.world, ctx);
			const netChanged = net !== app.hoverNet;
			app.hoverNet = net;

			const overLabel =
				!pin &&
				labelAt(app.schematic, pointer.screen, (world) => ctx.viewport.toScreen(world), ctx.viewport.scale);
			ctx.setCursor(
				pin
					? 'crosshair'
					: overLabel
						? 'move'
						: ctx.scene.top(pointer.world, ctx.tolerance)
							? 'pointer'
							: 'default'
			);
			if (pinChanged) ctx.invalidate('overlay');
			if (netChanged) ctx.invalidate('schematic');
		},

		pointerUp(pointer, ctx) {
			app.releaseButton();
			if (mode === 'wire' && wireFrom) {
				const to = ctx.snap.resolve(pointer.world, ctx.tolerance * 1.4, ctx.gridSize);
				if (to.x !== wireFrom.x || to.y !== wireFrom.y) {
					// Dragged from a pin, so the far end is the one that can be adrift.
					// Refused in silence: the preview has been red the whole way, which
					// says it better than a banner that then has to be dismissed.
					if (connectsAt({ x: to.x, y: to.y }, ctx.snap)) {
						app.addWirePath(wirePath({ x: to.x, y: to.y }, ctx));
					}
				}
				wireFrom = null;
				wireTo = null;
				handRouted = false;
			} else if (mode === 'move') {
				// Nothing to settle: the geometry on screen is already the answer.
				app.endMove();
				pendingJoin = null;
				if (!moved && pressedId && pressedWasSelected && !extending(pointer)) {
					// A click on an already-selected item narrows the selection to it,
					// so one component can be picked out of a group.
					app.selection = [pressedId];
				}
			} else if (mode === 'operate') {
				const part = app.schematic.instances.find((i) => i.id === pressedId);
				if (part && part.kind !== 'pushbutton') app.toggleSwitch(part.id);
			} else if (mode === 'turn') {
				turning = null;
			} else if (mode === 'label') {
				draggedLabel = null;
			} else if (mode === 'marquee' && marquee) {
				if (marquee.w > 2 || marquee.h > 2) {
					const hits = ctx.scene.enclosed(marquee).map((item) => item.id);
					app.selection = extending(pointer) ? [...new Set([...app.selection, ...hits])] : hits;
				}
			}

			mode = 'idle';
			marquee = null;
			pressedId = null;
			pressedSegment = null;
			moved = false;
			ctx.setCursor(app.locked ? runCursor(pointer, ctx) : 'default');
			ctx.invalidate('schematic', 'overlay');
		},

		wheel(wheel: EditorWheel, ctx: ToolContext) {
			// A knob under the pointer during a run turns, a notch a step.
			if (!app.locked || wheel.ctrl || mode !== 'idle') return false;
			const item = ctx.scene.top(wheel.world, ctx.tolerance);
			const part = item && app.schematic.instances.find((i) => i.id === item.id);
			const knob = knobFor(part);
			if (!part || !knob) return false;
			const now = performance.now();
			const first = !rolled || rolled.id !== part.id || now - rolled.at > NEW_TURN_MS;
			rolled = { id: part.id, at: now };
			const value = wheelTo(Number(part.params[knob.key]), wheel.deltaY, knob.range, wheel.shift);
			app.turn(part.id, knob.key, value, first);
			ctx.invalidate('schematic');
			return true;
		},

		pointerLeave(ctx) {
			hoveredPin = null;
			if (app.hoverNet !== null) {
				app.hoverNet = null;
				ctx.invalidate('schematic');
			}
			ctx.invalidate('overlay');
		},

		keyDown(event, ctx) {
			// A plain key held with Ctrl, Cmd or Alt is somebody else's shortcut:
			// Ctrl+R reloads the page and Alt+Left goes back, and taking them for
			// a rotation and a nudge kept the browser from ever seeing them.
			const chord = event.ctrlKey || event.metaKey || event.altKey;
			switch (event.key) {
				case 'Delete':
				case 'Backspace':
					if (chord) return false;
					// One-off edits get the full router — no frame deadline, the whole
					// cell budget. `routeDragged` is for the sixty routes a second of a
					// drag; a rotation is one, and it was the frame budget running out
					// on a long wire that used to hand a turned block an elbow through a
					// row of pins.
					app.deleteSelection();
					ctx.invalidate();
					return true;
				case 'r':
				case 'R':
					if (chord) return false;
					app.rotateSelection();
					ctx.invalidate();
					return true;
				// Flip: H turns the part over left to right, Shift+H top to bottom.
				// One key with a shift, because the two are the same gesture seen from
				// a quarter turn apart and a second letter would read as unrelated.
				case 'h':
				case 'H':
					if (chord) return false;
					app.flipSelection(event.shiftKey ? 'v' : 'h');
					ctx.invalidate();
					return true;
				// Plain letters as well as Ctrl+G / Ctrl+Shift+G, because a graphics
				// driver on Windows takes Ctrl+Shift+G for itself before the page
				// ever sees it, and a shortcut that sometimes opens a control panel
				// is worse than none.
				case 'g':
				case 'G':
					if (event.ctrlKey || event.metaKey || event.altKey) return false;
					app.groupSelection();
					ctx.invalidate();
					return true;
				case 'u':
				case 'U':
					if (event.ctrlKey || event.metaKey || event.altKey) return false;
					// One key undoes either kind of bundling. A group is taken apart
					// first, since a block sitting in a group is a member before it
					// is a box; with no group in the selection, a block is opened.
					if (app.selectedInstances.some((i) => app.groupOf(i.id))) app.ungroupSelection();
					else app.unboxSelection();
					ctx.invalidate();
					return true;
				case 'b':
				case 'B':
					if (event.ctrlKey || event.metaKey || event.altKey) return false;
					app.boxSelection();
					ctx.invalidate();
					return true;
				case 'a':
				case 'A':
					if (event.ctrlKey || event.metaKey) {
						app.selection = ctx.scene.all().map((item) => item.id);
						ctx.invalidate();
						return true;
					}
					return false;
				case 'Escape':
					// Escape belongs to whatever gesture is in flight, and only falls
					// through to clearing the selection when nothing is.
					if (abandon(ctx)) return true;
					app.selection = [];
					ctx.invalidate();
					return true;
				case 'ArrowLeft':
				case 'ArrowRight':
				case 'ArrowUp':
				case 'ArrowDown': {
					// One grid point, or five with Shift. Not while a drag is in flight:
					// the keyboard and the pointer would be fighting over the same
					// snapshot.
					if (chord || mode !== 'idle' || app.selection.length === 0) return false;
					const step = ctx.gridSize * (event.shiftKey ? 5 : 1);
					const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
					const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
					app.nudgeSelection(dx, dy, app.router());
					ctx.invalidate();
					return true;
				}
			}
			return false;
		},

		drawOverlay(painter: Painter, ctx: ToolContext) {
			const theme = currentTheme();

			if (marquee) {
				painter.rect(
					marquee,
					{ color: theme.accent, alpha: 0.12 },
					{ color: theme.accent, width: 1, dash: [4, 3] }
				);
			}

			if (pendingJoin) {
				// Ring the pin the drag is about to land on, so the join is deliberate
				// rather than a surprise.
				painter.dot(pendingJoin, 8, { color: theme.accent, alpha: 0.25 });
				painter.dot(pendingJoin, 3.5, { color: theme.accent });
			}

			if (mode === 'wire' && wireFrom && wireTo) {
				// Same feedback as the wire tool: a run that would end on nothing is
				// shown as one that will not be accepted.
				const adrift = !connectsAt({ x: wireTo.x, y: wireTo.y }, ctx.snap);
				const colour = adrift ? theme.danger : theme.accent;
				painter.polyline(wirePath({ x: wireTo.x, y: wireTo.y }, ctx), {
					color: colour,
					width: 2,
					dash: adrift ? [6, 4] : undefined
				});
				drawSnapHint(painter, ctx, wireTo, colour);
			} else if (hoveredPin) {
				// Idle over a pin: show that dragging from here would draw a wire.
				drawSnapHint(painter, ctx, hoveredPin, theme.accent);
			}
		}
	};
}

/** Exposed for tests: the item a click at `point` would select. */
export function selectionCandidate(ctx: ToolContext, point: Vec2): SchematicItem | undefined {
	return ctx.scene.top(point, ctx.tolerance)?.data as SchematicItem | undefined;
}
