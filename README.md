# House 38

A browser walkthrough and coordination model for the 38′ × 59′10″ plot. This is a concept review, with provisional engineering inputs. No stairs are included.

## Run

Use Node.js 24 or later and run `npm start`. Open [House 38](http://127.0.0.1:5173). The viewer uses local Three.js r170 modules in `vendor/`. A static web server serving the project root also works. Use HTTPS or localhost for browser gamepad access.

Click the round house button to expand the mode menu. Explore offers a furnished cutaway, exterior and room selector. Use the selector to move between levels. Construction has 16 steps with playback. Engineering exposes the frame and service layers, drawings, trace controls and review register. Simulation lets you select a scenario, operate devices or change lamps. Tools opens legacy camera, measurement, layer, schedule, estimate and print controls.

## Playing

The walk hides the design panels. The map starts off. Press Escape or Options to pause and access the walk menu. The touch version keeps a small pause button.

| Action | Keyboard and mouse | DualSense standard mapping |
| --- | --- | --- |
| Start or resume | Choose first or third person, Escape to resume | Options |
| Move | WASD | Left stick |
| Aim | Drag or double click for pointer lock | Right stick |
| Run | Shift | Hold R2 or L3 |
| Interact | E or click a nearby part | Cross |
| Switch room lights | L | L1 |
| Replace targeted lamp | B | D-pad down |
| Dim or brighten lamp | [ or ] | D-pad left or right |
| Crouch | Hold C | Circle |
| Change camera | V | Triangle |
| Flashlight | F | Square |
| Map | M | D-pad up |
| Expose services | X | R1 |
| Pause | Escape | Options |
| Exit walk | Select Exit walk while paused | Create while paused |

Connect over Bluetooth or USB, focus the page and press a controller button. Check Explore for connection status. Nonstandard mappings are ignored. The controller can start a walk from the current destination. Select rooms and configure scenarios with the pointer. On a touch device drag the left side for movement and the right side for aiming. Tap a nearby object to use it.

Aim at an individual light to toggle it independently. Use the wall rocker for the room. With no light targeted, dimming and replacement use a room light. Circuit isolation and outage scenarios still apply. The pause menu also offers room lighting and replacement controls. In each bathroom, try the mixer, shower head and flush button. A flush ends after three simulated seconds. The floor drain is passive. Use Simulation to trace a fixture or isolate its water branch.

Preferences includes a controller vibration toggle. Steps, impacts, doors, switches, water and unavailable supplies have different effects on browsers and pads that expose rumble. Missing vibration support leaves input working. Options pauses the walk and stops any current effect.

Explore defaults to Realistic. Choose Simple model in Preferences to reduce surface detail. The realistic renderer uses [local material maps](assets/README.md), environment lighting, procedural sky and flame shaders, fixture glow, moving rain and visible water jets. [House.glb](review/House.glb) includes the furnished geometry, texture maps and fan animation. Browser shaders, operating controls and simulation effects run in the viewer. STL carries geometry only.

## Review deliverables

[Eight open reviews and requested owner inputs](review/Owner-inputs.md) explains each change and the evidence still needed. Engineering offers [pad offsets](review/Pads.csv), [boundary openings](review/Edges.csv), [circuit groups](review/Circuits.csv) and [drain falls](review/Falls.csv). Local notes are included in Model JSON. The four schedules use the current model.

The geometric audit screens services against the structural frame and opening boxes, plus power and data against cold, hot, rain and drainage routes. It uses model radii plus a 0.01 ft numerical margin. It does not check all service pairs, penetration details or required code clearances.

The kitchens have recessed sink bowls, taps, strainers, hoods and separate exhaust routes. Select the sink or mixer to run water and the hood to switch its extractor. Brushed metal, granite, tile and limewash surfaces are generated and reused locally. Static vertex shading improves visibility at room corners without a screen-space rendering pass.

[All 92 original findings](review/Findings-92.csv) are tracked individually against the baseline in `scripts/baseline.json`. The current geometry passes 84 of the original checks. Eight items remain open for survey, design or specialist review.

| Original findings | Change and limits |
| --- | --- |
| 12 footings and 12 bedding footprints | Shifted each full footprint inside the modeled plot while retaining the column grid. Contact checks cover the column footprint and pad. Eccentric foundation loads and actual construction space remain unverified. |
| 47 service crossings | Revised route segments. The test checks against structural frame boxes expanded by the modeled service radius plus 0.01 ft. Shared paths, service-to-service clearances and slab penetrations still need coordination. |
| 7 openings | Shifted jambs locally on the same walls, retaining opening widths. An additional jamb was adjusted after tightening the check. The test covers the opening plane, not every swing and hardware clearance. |
| 6 equipment conflicts | Relocated AC units clear of furniture using a 0.5 ft screening envelope. Verify actual service space for the selected units. |
| 8 pending reviews | Foundations and frame, boundary openings, electrical design, drain levels, ventilation, water supply, terrace guards and chimney details. |


- [Findings](review/Review.csv) lists provisional boundary, opening, service and structural checks. Multiple entries can concern the same location. Candidate intersections are geometric screening results. Resolve them against survey and engineering documents before construction.
- [Rooms](review/Rooms.csv), [devices](review/Devices.csv) and [quantities](review/Quantities.csv) list concept contents, network assignments and preliminary counts and lengths. G, U and T correspond to floor indices 0, 1 and 2.
- [Ground](review/house_engineering_drawing_gf.svg) and [upper](review/house_engineering_drawing_2f.svg) plans use the viewer's component records. Use Engineering for separate system diagrams, model JSON, animated fan GLB, OBJ and service STL.
- Four print files in `stl/` preserve the original file names. They are assemblies of shells. Check thin parts, supports and unions with a slicer before fabrication. The roof alignment lugs are print-only.
- Site fields, lighting choices, simulation state and last player location are kept in local browser storage. Bearing is an illustrative rotation in degrees. Other site fields are review notes.

## Limits

The destinations are navigation regions. Their bounding rectangles may overlap, especially around the open hall. The original room sizes, structure and two-floor arrangement remain design inputs. Confirm setbacks, adjacent walls, foundations, clearances, guard heights, loading, reinforcement, flue construction, drainage levels, waterproofing, electrical protection and equipment access with qualified professionals. Service lines show proposed connections. They do not detail every bend, sleeve, junction, cable or trap. Crossings and access checks are incomplete and do not constitute engineering approval.

Lighting uses a limited pool of nearby lights, illustrative footprints and estimated lamp energy. Water flow, rain collection, circuit and failure behavior are simplified scenarios. The construction sequence is educational. Items such as furniture, plants, people and equipment are procedural approximations. GLB carries geometry and fan animation. Interaction logic runs in the browser. Estimates use gross volumes and allowances with possible overlaps. Zero service rates are unpriced.

## Development

Run `npm ci`, then `npm test` for data and simulation checks. Browser testing and file generation use Playwright with installed Chrome on macOS or `npx playwright install chromium` elsewhere. Run `npm run browser` for desktop and touch smoke tests including simulated standard controller input, destination visits, entrance collisions, static face overlap checks and exports. Run `npm run generate` to refresh the review files, textured GLB and four STL assemblies. The legacy Python entry point calls that same generator and requires the Node dependencies.

The room and network definitions live in `js/building.js`. The existing shell in `js/app.js` registers wall openings when it builds the geometry. `js/model.js` integrates that shell into a common runtime component registry. Drawings, review checks and print exports read the registry. Coordinates are feet with Y up and increasing Z toward the front yard.
