import { inputs } from './coordination.js';
import { rooms, stages, scenarios, palette } from './building.js';
export const $ = (id) => document.getElementById(id);
export const options = (list) =>
  list.map((value, i) => '<option value="' + i + '">' + value + '</option>').join('');
export function mount(w, issues) {
  const layers = [
    'Structure',
    'Slabs',
    'Masonry',
    'Joinery',
    'Rebar',
    'Finishes',
    'Furniture',
    'Fixtures',
    ...Object.keys(palette),
  ];
  document.body.insertAdjacentHTML(
    'beforeend',
    `
 <div id="launcher">
 <button id="orb" aria-label="House menu" aria-controls="nav" aria-expanded="false">
 <svg viewBox="0 0 24 24"><path d="M2 11 12 3l10 8v10H2zM9 21V11h6v10"/></svg>
 </button>
 <nav id="nav" aria-label="House modes" hidden>
 ${[
   ['Explore', 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M8 16l2-6 6-2-2 6z'],
   ['Construction', 'M2 16h20v3H2zM4 16a8 8 0 0 1 16 0M10 10V4h4v6'],
   ['Engineering', 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5'],
   ['Simulation', 'M8 5v14l12-7z'],
   ['Tools', 'M3 6h5m4 0h9M3 12h11m4 0h3M3 18h4m4 0h10M8 4h4v4H8zM14 10h4v4h-4zM7 16h4v4H7z'],
 ]
   .map(
     ([name, path], i) =>
       '<button ' +
       (i === 4 ? 'id="tools"' : 'data-tab="' + i + '"') +
       '><svg viewBox="0 0 24 24"><path d="' +
       path +
       '"/></svg><span>' +
       name +
       '</span></button>',
   )
   .join('')}
 </nav></div>
 <section id="studio"><button id="fold" aria-label="Close panel">×</button><small id="overline">38 × 59′10″ &nbsp; / &nbsp; DESIGN REVIEW</small><h2 id="title">Explore</h2>
 <footer id="dock"><span id="location"></span><span id="stats"></span><button class="go" id="walk">Walk inside</button></footer>
 <div id="drawer">
 <section id="tab0">
 <div class="pair"><button id="overview">Cutaway</button><button id="exterior">Exterior</button></div>
 <label>Go to room<select id="destination">${options(rooms.map((r) => ['G', 'U', 'T'][r.f] + ' · ' + r.name))}</select></label>
 <div class="pair"><button id="first" class="go">First person</button><button id="third">Third person</button></div>
 <button id="resume">Resume saved walk</button>
 <details><summary id="gamepad">PS5 controller &amp; touch</summary>
 <p>Connect DualSense by Bluetooth or USB, then press a button. Options starts or pauses the walk. Left stick moves, right stick looks. R2 or L3 runs. Cross operates, Circle crouches, Triangle changes view, Square toggles the torch. L1 switches room lighting. Aim at a lamp and use D-pad left or right to dim or brighten it, down to replace it, up for the map. Share exits while paused.</p>
 <p>Touch · drag left to move, right to look. Tap to interact. Tap the house button for walk controls.</p></details>
 <p>Drag to look · WASD to move · Shift to run · C to crouch · V to change camera · E to use · L room lights · B change lamp · [ ] dim · F for torch · M for map · X for services · Esc to pause or resume</p>
 <div class="pair"><button id="plan">Floor plan</button><button id="estimate">Estimate</button></div>
 </section>
 <section id="tab1">
 <b id="progress"></b><input id="stage" type="range" min="1" max="16" value="16" aria-label="Construction stage">
 <div class="pair"><button id="back">Previous</button><button id="next">Next</button></div><button class="go" id="play">Play construction</button>
 <button id="visit">Walk this stage</button><p id="eligible"></p>
 <p>Illustrative assembly order. Use Engineering for a transparent view of concealed services.</p>
 </section>
 <section id="tab2">
 <div class="pair"><button id="xray">Transparent</button><button id="explode">Separate floors</button></div>
 <label>Section height<input id="slice" type="range" min="-3" max="40" value="40" step=".1"></label>
 <div id="layers">${layers.map((k) => '<label><input type="checkbox" checked data-layer="' + k + '"><i style="background:' + (palette[k] || '#a6afac') + '"></i>' + k + '</label>').join('')}</div>
 <div class="pair"><button id="only">Isolate selection</button><button id="all">Show all</button></div>
 <label>Review register · ${issues.length} checks<select id="issue">${options(issues.map((i) => i.id + ' · ' + i.evidence))}</select></label><p id="finding"></p>
 <button id="focus">Locate finding</button>
 <details><summary>Drawings &amp; downloads</summary>
 <select id="sheet">${options(['Frame', 'Water', 'Electrical', 'Ceiling', 'Elevation', 'Section'])}</select>
 <select id="sheetFloor">${options(['Ground', 'Upper', 'Roof'])}</select>
 <button id="svg">Download SVG</button>
 <div class="pair">${['GLB', 'OBJ', 'Services STL', 'Model JSON', 'Review CSV', 'Pads CSV', 'Edges CSV', 'Circuits CSV', 'Falls CSV', 'Rooms CSV', 'Devices CSV', 'Quantities CSV'].map((v) => '<button data-file="' + v + '">' + v + '</button>').join('')}</div>
 </details>
 <details><summary>Provisional site inputs</summary>${inputs.map(([v, label]) => '<label>' + label + '<input data-site="' + v + '" placeholder="Pending"></label>').join('')}</details>
 <p>Concept only · verify structure, services, clearances and site conditions before construction.</p>
 </section>
 <section id="tab3"><label>Scenario<select id="scenario">${options(scenarios)}</select></label>
 <div class="pair"><button id="run" class="go">Run scenario</button><button id="reset">Reset</button></div><p id="result"></p>
 <div class="pair"><button id="day">Day</button><button id="night">Night</button></div>
 <label>Hour <b id="clock"></b><input id="hour" type="range" min="0" max="23" value="8"></label>
 <button id="coverage">Show light footprints</button>
 <p id="energy"></p><div class="pair"><button id="allLights">Lights on</button><button id="dark">Lights off</button></div>
 </section>
 <div id="inspector">
 <label>Device or moving part<select id="device"></select></label>
 <p id="spec"></p>
 <div class="pair"><button id="use">Operate</button><button id="trace">Trace route</button></div>
 <button id="isolate"></button>
 <div id="lamp"><label>Replacement<select id="style"><option>Downlight</option><option>Spot</option><option>Pendant</option><option>Sconce</option></select></label>
 <label>Brightness<input id="dim" type="range" min="0" max="100"></label>
 <label>Colour temperature<select id="temp"><option value="2700">Warm · 2700 K</option><option value="3000">Soft · 3000 K</option><option value="4000">Neutral · 4000 K</option><option value="6000">Cool · 6000 K</option></select></label></div>
 </div>
 <details><summary>Preferences</summary><label>Appearance<select id="appearance"><option>Realistic</option><option>Simple model</option></select></label><select id="quality" aria-label="Graphics quality"><option>Low</option><option>Medium</option><option>High</option></select><label><input type="checkbox" id="sound"> Interaction sounds</label><label><input type="checkbox" id="rumble" checked> Controller vibration</label><button id="clear">Restore defaults</button></details>
 </div></section>
 <div id="game" hidden><div id="actions" hidden><b>Walk paused</b><button id="camera">View</button><button id="torch">Torch</button><button id="map">Map</button><button id="duck">Crouch</button><button id="roomSwitch">Room lights</button><button id="changeBulb">Swap lamp</button><button id="pause">Resume</button><button id="endWalk">Exit walk</button></div><button id="near"></button><canvas id="mini" width="190" height="300"></canvas></div>
 <div id="message" role="status"></div>`,
  );
}
