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
| Crouch | Hold C | Circle |
| Change camera | V | Triangle |
| Flashlight | F | Square |
| Map | M | D-pad up |
| Expose services | X | R1 |
| Pause | Escape | Options |
| Exit walk | Select Exit walk while paused | Create while paused |

Connect over Bluetooth or USB, focus the page and press a controller button. Check Explore for connection status. Nonstandard mappings are ignored. The controller can start a walk from the current destination. Select rooms and configure scenarios with the pointer. On a touch device drag the left side for movement and the right side for aiming. Tap a nearby object to use it.

## Review deliverables

- [Findings](review/Review.csv) lists provisional boundary, opening, service and structural checks. Multiple entries can concern the same location. Candidate intersections are geometric screening results. Resolve them against survey and engineering documents before construction.
- [Rooms](review/Rooms.csv), [devices](review/Devices.csv) and [quantities](review/Quantities.csv) list concept contents, network assignments and preliminary counts and lengths. G, U and T correspond to floor indices 0, 1 and 2.
- [Ground](review/house_engineering_drawing_gf.svg) and [upper](review/house_engineering_drawing_2f.svg) plans use the viewer's component records. Use Engineering for separate system diagrams, model JSON, animated fan GLB, OBJ and service STL.
- Four print files in `stl/` preserve the original file names. They are assemblies of shells. Check thin parts, supports and unions with a slicer before fabrication. The roof alignment lugs are print-only.
- Site fields, lighting choices, simulation state and last player location are kept in local browser storage. Bearing is an illustrative rotation in degrees. Other site fields are review notes.

## Limits

The destinations are navigation regions. Their bounding rectangles may overlap, especially around the open hall. The original room sizes, structure and two-floor arrangement remain design inputs. Confirm setbacks, adjacent walls, foundations, clearances, guard heights, loading, reinforcement, flue construction, drainage levels, waterproofing, electrical protection and equipment access with qualified professionals. Service lines show proposed connections. They do not detail every bend, sleeve, junction, cable or trap. Crossings and access checks are incomplete and do not constitute engineering approval.

Lighting uses a limited pool of nearby lights, illustrative footprints and estimated lamp energy. Water flow, rain collection, circuit and failure behavior are simplified scenarios. The construction sequence is educational. Items such as furniture, plants, people and equipment are procedural approximations. GLB carries geometry and fan animation. Interaction logic runs in the browser. Estimates use gross volumes and allowances with possible overlaps. Zero service rates are unpriced.

## Development

Run `npm ci`, then `npm test` for data and simulation checks. Browser testing and file generation use Playwright with installed Chrome on macOS or `npx playwright install chromium` elsewhere. Run `npm run browser` for desktop and touch smoke tests including simulated standard controller input, destination visits, entrance collisions, static face overlap checks and exports. Run `npm run generate` to refresh the review files and four STL assemblies. The legacy Python entry point calls that same generator and requires the Node dependencies.

The room and network definitions live in `js/building.js`. The existing shell in `js/app.js` registers wall openings when it builds the geometry. `js/model.js` integrates that shell into a common runtime component registry. Drawings, review checks and print exports read the registry. Coordinates are feet with Y up and increasing Z toward the front yard.
