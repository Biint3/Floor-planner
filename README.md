# Floor Planner

A browser-based floor planner with a 2D plan editor and 3D views. You can import floor plans from Danish property brochures and estate-agent listings (PDF or image) and turn each one into an editable model.

## Features

- **Plan view:** walls, doors (with swings), windows, sliders and openings, plus rooms with areas, coloured furniture with soft shadows, chain dimensions, a scale bar and a north arrow. Room names and areas sit on white labels. The paper grid shows while you draw (walls, rooms, doors, windows, measuring); otherwise the plan is a plain sheet. The *Photo* / *Drawing* switch on the plan shows floors and furniture as photographed from above, or as drawn symbols (kept per browser). Furniture, dimensions and the original plan are switched on and off from the bar at the top right of the plan. Multiple floors (Stueplan / 1. sal / Kælder…) with a ghost of the floor below.
- **Floor finishes:** each room has a floor (oak, light oak, walnut, pine and soaped pine boards, oak and dark strips, parquet, herringbone, white, grey or dark tiles, hexagons, white and blue mosaic, terracotta, pebbles, terrazzo, concrete, carpet, entrance mat, vinyl, dark linoleum, decking in three woods), drawn at real plank and tile size in the plan and used in 3D. The room type picks a sensible default (tiles in the bathroom, concrete in the garage…). Change it from the swatch next to a room in the Rooms tab, or in the room's properties, which can also apply it to every room.
- **Wall paint:** the *Paint* tool (P) has 16 colours and any colour of your own. Click a wall to paint the side you click, or switch to *Whole room* and click in a room. It works in the plan, in 3D and in Interior, and shows the paint on the wall before you click. A wall that runs past several rooms is painted room by room, and one that is cut in pieces is painted as one. The panels of a wall and a room have the same colours. A room's colour also goes on walls you add or move later; a wall can have a colour of its own (`src/paint.ts`, `src/paint-ui.ts`). The plan shows paint as a band along the wall. The outside of the house keeps its facade. Below the colours are wall finishes: white tiles (light or dark grout), metro, grey, slate and terracotta tiles, red and light brick, limewash, textured wallpaper and wood slats. A finish goes wherever a colour can and is stored in its place, by name (`FINISHES` in `src/paint.ts`).
- **Rooms by themselves:** when the walls you draw close a space, it becomes a room and its panel opens to name it. A wall across a room divides it: the larger part keeps the name, and both keep the floor and paint. Pulling the end of a wall up to another one does the same, and railings that close a space against the house make a balcony. Undo takes back the wall and the room together; delete the room to keep only the walls (`src/autorooms.ts`).
- **Moving walls:** drag a wall, or one of its end points, and the room floors on both sides follow, walls that end against it stay attached, and doors and windows in the neighbouring walls stay in place. While you drag, the plan shows the free distance on each side (or the length of each wall at the end point), with the change so far, and the room areas update.
- **Moving doors and windows:** drag one along its wall, or towards any other wall and it hops over to it. It stays clear of corners and of the other openings, and a door opens into the room you drag it from. Drag the handle on either end of a selected one to change its width: the other end stays put, in 5 cm steps (Shift for 1 cm), up to the corner or the next opening (`src/openings.ts`).
- **Door and window looks:** the panel of a selected door or window shows it from the front and from above, with pictures to pick its type (hinged, double, pocket, barn, folding, glass slider, window, open), design, colour, handle and the way it opens, usual widths, and a button to give every similar door or window the same look. The plan and the 3D views follow (`src/joinery.ts`, `src/openingpics.ts`, `src/opening-ui.ts`).
- **Railings:** select a balcony or terrace and pick a *Railing* (bars, glass, horizontal rails, wood or a low wall, with its height and colour). It goes on every outer side, the walls of the house stay, and a balcony drawn without walls gets a railing around it. Select one side to change only that one: any wall can be shown as a railing, also around a stairwell. The plan draws railings thin, and in 3D the balcony is open: no roof or ceiling above it.
- **Columns and stairs:** the *Stairs & columns* shelf has columns (square, round, octagonal, steel H) and stairs (straight, L-shaped, U-shaped, spiral). A column has a finish (woods, paint, concrete, stone, steel), usual sizes and an optional base and top; it may stand in a wall and is drawn over it. Stairs have a turning side, a landing or turning steps in the corner, closed, open or boxed-in steps, handrails, a number of steps and a width, and the panel says how steep they are. Both go up to the ceiling or to a height of their own. The plan shows the way up with an arrow and a dashed outline over what is below. They are part of the building: hiding or clearing the furniture and the interior designer leave them alone (`src/structure.ts`, `src/furn/structure.ts`).
- **Stairs between floors:** stairs that reach the ceiling come up through an opening in the floor above. It is worked out from the stairs, never stored, so it moves, turns, grows and goes with them. The plan of the upper floor shows the steps going down, with an arrow; double-click them to go to the stairs, and the stairs' panel has a button the other way. In 3D the floor and the ceiling have a real hole, through which you see the other floor, and a railing stands around it, except along walls and where you step off (a checkbox leaves it out). In *Walk* you go up and down them: past half way the other floor becomes the open one, without a cut (`src/stairwalk.ts`). The interior designer keeps the opening free (`src/stairwells.ts`, `src/three-stairwells.ts`).
- **Editing furniture in 3D:** in the 3D and Interior views, dragging always turns the view, also when it starts on furniture, so nothing moves by accident. Click an item to select it (blue outline, properties in the side panel); the selected item can then be dragged across the floor to move it (5 cm steps, Shift for 1 cm; wall items snap to walls), or drag the round handles on its sides and corners to resize it (the opposite side stays put). A small toolbar above it turns it 90°, duplicates or deletes it; E, arrow keys and Delete work too. Click empty space to deselect.
- **Doors and windows in 3D:** in the 3D and Interior views, click a door or window to select it: the side panel is the same as in the plan. The selected one can be dragged along its wall or onto another wall, and a window also up and down once it is pulled 15 cm; the round handles on its sides change the width, height and sill (5 cm steps, Shift for 1 cm). The small toolbar above it changes the way a door opens, or deletes it. Furniture seen through a doorway is picked before the door (`src/three-openings.ts`).
- **Chairs that belong to a table or desk:** dining tables (long, round and wall-facing) and desks come with their chairs, and those can stand tucked in, set at the table or pulled out as if someone is sitting there. Use the *Chairs* slider or the *Tuck in / Normal / In use* buttons in the side panel. You can also drag the orange grip on the front chairs in the plan, or, with the table selected, drag any of its chairs in 3D. The setting is saved per item (`chairGap`, metres from the table edge to the seat centre) and drawn the same in the plan and in 3D. Desks now also get their swivel chair in 3D.
- **Wall-facing table:** a dining table with chairs on one long side only, for a narrow kitchen or under a window. Place or drag it near a wall and it turns its back to the wall and goes against it (`against` in the catalogue, `backToWall` in `src/wallsnap.ts`); hold Shift or Alt to leave it free.
- **Walls are stoppers:** when you move or resize a piece of furniture, in the plan or in 3D, it stops at the wall face (outlined in red) and slides along the wall instead of going through it. Keep dragging into another room and it hops over the wall as soon as it fits there; it never hops out of the house. Door openings can be passed, windows can't; wall- and ceiling-mounted items are exempt, and an item that already sits in a wall moves freely until it is clear. Hold Alt to pass through anyway.
- **What covers what:** the plan draws furniture by its real height (`src/stacking.ts`): chairs and stools go under table tops, rugs under everything, lamps and hung bikes on top. A selected piece can be dragged from any part of it, also where a table hides it; clicking the same spot again selects the next piece below.
- **Several at once:** Shift (or Ctrl, ⌘) + click adds furniture, walls, doors, windows and rooms to the selection or takes them out, and Shift + drag draws a box that takes in everything completely inside it. The *Select area* tool (B) does the same without a key, and Ctrl+A takes the whole floor. Drag one of them to move them all: furniture keeps its arrangement and stops at walls, walls take their corners, openings and floors along, and doors and windows on a wall that stays slide along it. The panel shows how many of each kind there are, to keep only one kind or leave one out; turn, duplicate, delete and the arrow keys work on all of them (`src/selection.ts`, `src/groupmove.ts`).
- **Editing furniture:** a small bar above the selected item turns it, duplicates it, marks it as *Fixed* or deletes it; the side panel has the same actions at the top, then colour, size and one rotation control. Drag an item to move it, drag the square handles on its corners and edges to resize it, and drag the round knob to turn it (15° steps, Shift for fine control). Each item has a finish, picked from samples in the side panel.
- **Top bar:** the case's name in full (click to rename) with a ▾ that opens *My cases*, its variants as tabs below, the view switch in the middle, and undo, sync, *Import plan* and *Furnish & style* on the right. The floors (Stueplan / 1. sal…) and *+ Floor* sit at the top left of the plan.
- **Side panel:** tabs for Rooms, Furniture and the selected item. Drag the panel's left edge to make it wider or narrower (double-click resets it; the width is kept in the browser). The furniture is on shelves by room and use (`src/shelves.ts`), listed down the left, each split into groups such as *Base cabinets* or *Beds*; an item can be on more than one shelf. Real products from shops carry the shop's name and stand first among the pieces of their kind, as well as under *From shops*. Search looks through all of them, in English, Danish (with or without æøå) and other common words (couch, closet), and what you placed last is at the top of *All*. Drag an item onto the plan, or pick it and click where it goes.
- **Tools:** on the left with their names, grouped in Draw, Add and Check (`src/toolbar-ui.ts`): select, pan, wall, room, door, window, stairs, furniture, paint, measure and set scale. *Hide names* makes the column narrow; staying on a tool shows how it works and its key. The tool in use has a bar at the bottom of the plan that says what to do next and holds its choices: inner wall, outer wall or railing and how thick, the type and width of a door, the style and width of a window, a room inside walls or by its corners (`src/tooloptions.ts`). Backspace takes back the last point; Esc drops what is being drawn, and then leaves the tool. Drawing snaps to corners, walls (and their middle) and 45° angles, lines up with other corners, and matches the length of parallel walls, with dashed guide lines showing why (`src/guides.ts`); Shift turns the helpers off. On a touch screen, slide to aim and lift to place the point. Undo/redo.
- **3D views:**
  - *3D* is an orbiting dollhouse of one floor or all floors.
  - *Exterior* adds a facade material (brick, render, black boards…) and a gable, hip or flat roof with eaves, gutters and a choice of covering.
  - **Location:** pick where the home stands: open lawn, by a lake, by a pond and a stream, in an apartment block, on a villa street, by the sea, in the forest or in the mountains. It shows in *Exterior*, *Walk* and through the windows in *Interior*. In the apartment block the home is one of the flats: the ones above, below and next door are copies of its own outline, windows and balconies, joined where it has no windows, with a stairwell at its front door. The floor is read from the address ("2. tv") and can be changed. *Turn the surroundings* turns them a quarter turn. Saved with the design (`location`, see `src/locations.ts`); the surroundings are made in `src/scenery*.ts`, in at most about 25 draw calls and 130,000 triangles.
  - *Interior* is a room-level view with ceilings and lamps.
  - *Walk* is first person (WASD + drag); walk onto stairs to change floor.
  - The side panel fits each view: *Daylight* (a slider and Morning / Midday / Evening) moves the sun in every view, *Camera* has *Angle* and *Top down* in 3D and Exterior and saves a PNG, and the facade and roof settings show only in Exterior.
  - Interior opens from the back of the room, looking along its longest view.
- **Rooms:** automatic room detection from walls, Danish room-name recognition (Stue, Køkken/alrum, Værelse, Bad, Bryggers, Entré…), and auto-furnishing per room type in a style you choose (see *Interior designer* below). Open-plan rooms that combine a kitchen with a living area ("Stue / Køk. / Alrum", "Køkken/alrum") get a kitchen run, fridge, island with stools, sofa corner and, where there is room, a dining table near the kitchen. Furniture is kept inside the room outline, so L-shaped rooms work too.
- **Furniture library:** about 120 items with English and Danish names (Sofa · Sofa, Brændeovn, Køjeseng, Opvaskemaskine, Knagerække, Barnevogn, Pendel…), each with a plan symbol and a built-in 3D model. Wall items such as radiators, coat hooks, bike hooks and shelves snap to the nearest wall and have a height above the floor.
- **Kitchen units:** next to the ready-made *Kitchen counter*, the *Kitchen* shelf has 19 single pieces (`src/units.ts`): base, drawer, sink, oven & hob, dishwasher, under-counter fridge, corner and open base units, a loose worktop, wall cabinets (closed, glass, open, corner), an extractor hood, larder, tall oven and built-in fridge units, a hob and a microwave. Units line up by themselves (`src/unitsnap.ts`): the back against the wall, the sides against the next unit or into the corner, wall units in line with what is below, and side by side or back to back on an island. Hold Shift or Alt to place freely. *Copy* puts the next unit beside the first, and the side panel has the standard widths. Wall units are a dashed outline in the plan. The interior designer never moves these units and plans around them.
- **Corner wardrobes:** an L-shaped one (*Hjørnegarderobe*) with a run along each wall, and an angled one (*Hjørneskab*) with one front across the corner. Click in or near a corner and they turn into it (Shift or Alt: free) and close up to other wardrobes. The panel gives the length of the left and right side, with a button to swap them; the corner stays put. The floor inside the L is free for other pieces. Shapes in `src/robeshape.ts`, kinds in `src/wardrobes.ts`, corner rules in `src/corners.ts`, model in `src/furn/corner-wardrobe.ts`.
- **L-shaped sofas:** a corner sofa (*Hjørnesofa*) with a back along both walls, which goes into a corner and is sized per side like the corner wardrobes, and a sofa with a chaise (*Sofa med chaiselong*) on the left or the right; its panel changes the side. The floor inside the L is free for the coffee table. Shapes in `src/sofashape.ts`, model in `src/furn/corner-sofa.ts`.
- **Realistic furniture:** every piece, bikes included, is modelled in detail with real materials (woven fabrics, leather, veneers, stone, brushed steel, glass), and the plan's *Photo* style shows the same model from above. Each kind comes in a short set of finishes that suit it (`src/looks.ts`): leathers, linen, wool, bouclé and velvet for a sofa, woods and marble for a table, painted or wooden fronts with a matching worktop for a kitchen, steel or enamel for a fridge. Beds have bedding and frame apart. An item saves the material and its colour (`mat`, `color`); older designs with only a colour keep it, shown as *Current*. *Bed with wardrobe wall* (Seng med skabsvæg) wraps a double bed in tall wardrobes, lit shelf niches, floating nightstands and a bridge of cabinets: a good fit for small bedrooms.
- **Shelves, lights and decor:** open and hanging shelves, table, wall, ceiling and floor lamps that light the room, pictures, mirrors, curtains, a slatted wall, plants, vases, books, baskets and more (`src/homeware.ts`, models in `src/furn/shelving.ts`, `lights.ts`, `wallpieces.ts` and `accessories.ts`). About 50 real products from IKEA and Finnish Design Shop are among them (`src/shop-home.ts`, models in `src/three-shop-home.ts`).
- **Small things stand on furniture:** put a lamp or a vase on a table or shelf and it stands on it; *Stands on* in the side panel picks another board or the floor. They come along when the piece is moved, turned, resized or copied (`src/surfaces.ts` knows every top and board: how high, how big and how much room there is over it).
- **Rearranging what is on it:** the vase, lamp and books a piece is shown with can be moved and removed too. In 3D (and in the plan) the first click takes the piece, the next one the thing on it; the frame under the pointer shows which. Drag it along its shelf, to another shelf, onto another piece or to the floor (`src/arrange.ts`), or press Delete. *On it* in the side panel lists everything there and adds more with one click (`src/things-ui.ts`). Until someone touches them those things are drawn by the piece itself; the first time, they become objects of their own in the same places (`src/unpack.ts`), and `Furniture.style` keeps how each one looked. They are not on the shopping list; what you add is.
- **Small objects:** teapot, laptop, globe, record player, towels and some thirty more (`src/objects.ts`, models in `src/furn/objects.ts`). A builder that draws one of these on a piece goes through `thing()` in `src/furn/styling.ts`, so that it can be taken off.
- **From shops:** real products at the size the shop gives, with their own 3D model and a link to the product page. So far: the IKEA MITTZON desk (140 × 80 cm, oak veneer and white; also sold in 140 × 60, 120 × 80 and 120 × 60), the IKEA LÅNGFJÄLL chair (Gunnared beige and white), the IKEA PAX corner wardrobes with GRIMO doors (110/110 cm) and GULLABERG doors (161/111 cm), and the Nimara Lewis round table in oak veneer, which extends: pick closed (100 cm), one leaf (140 cm) or two leaves (180 cm) in its panel. They are listed in `src/shops.ts` and modelled in `src/three-shops.ts`; the note at the top of `shops.ts` says how to add one.
- **My items:** add your own furniture from a shop link (IKEA, JYSK, ILVA, Bolia… – name, photo and width/depth/height are read from the page), from a 3D file (.glb, sized from the model) or from just a photo and a size; pasted size text such as "Bredde: 228 cm Dybde: 95 cm" also works. Items are kept in the browser under *My items*. The plain product photo (on white) is picked from the page's images, and the item's colour is taken from it. The name decides which built-in piece it is drawn as ("Garderobeskab" → wardrobe, "Sofabord" → coffee table…), in the item's own size and colour, in the plan and in 3D; you can change that under *Shown as*. Sizes listed for the shipping package are ignored, and an unlikely size is flagged. Shops rarely offer their 3D models for download, so for the exact look add a GLB from Sketchfab, Poly Haven or the maker.
- **Sloped ceilings (skråvægge):** for attic floors, select an outer wall and switch on *Sloped ceiling*: set the knee wall height and the roof pitch (a small section drawing shows the result), flip it to the other side, or copy it to the parallel outer walls in one click. The plan shades the band under the slope, darker where it is lower, hatches the part below 1.5 m headroom, and draws 1.0 / 1.5 / 2.0 m height lines. Furniture that is too tall for the ceiling above it gets a red outline and a "!" badge, with an explanation in its properties; auto-furnish keeps tall pieces out of the low part, the bike check uses the real ceiling height, and the room panel shows how much floor has less than 1.5 m headroom. In 3D the slope is a see-through panel in the dollhouse view and a real ceiling in the interior and walk views.
- **Bikes and bike storage** (see below).
- **Real 3D models:** any item can use a glTF/GLB model instead of its built-in shape (see below).
- **On a phone** the views are in a tab bar at the bottom and the side panel is a sheet under the plan: tap its grab bar to open or close it. It opens for the plan and when you select something, and closes for the 3D views so they get the whole screen. Below 1000 px wide the side panel stays, a little narrower.
- **Cases and variants:** a case is one home, and holds all the designs you try for it as variants. The tabs under the case's name switch between them, on the same floor and in the same view. *New variant* copies the open one; the ▾ on the open tab renames, duplicates, deletes or moves it to another case, or makes it a case of its own. Renaming the case renames it for all its variants. A variant marked `asIs` is the home as it is today: it is called *Current state* and always comes first; a copy of it is an ordinary variant.
- **My cases:** every case once, with a picture of its plan and its variants. Put cases in folders (drag, or ⋯), move the ones you are done with to the Archive, open *Shared* for the ones other people have too, search by name, variant or folder, sort, and choose pictures or a compact list. Cases are saved in the browser (localStorage). You can save and open a plan as a JSON file and export a PNG.
- **A flat's financial case:** a case named after a flat's address (as the brochure import names it) is that flat's. The chart button next to the name opens it in the Apartment analyzer (`apartments.kontoro.app/#flat=<address>`), where all its variants show and can be switched.
- **Sync with your email:** *Sign in to sync* (top right) emails you a 6-digit code, no password. Once signed in, cases, folders, *My items*, *My bikes* and the wall/model settings are saved to your account and kept the same on every device where you sign in with that email. Changes go up a few seconds after you make them and come down when you open or return to the app. If the same project was changed in two places before they synced, the newer version stays and the other is kept beside it as a variant marked *(other version)*; folders changed in two places are merged. The same goes for two tabs in one browser. If this browser's storage is full, a red notice says that your latest changes are not saved. The Anthropic API key and imported 3D model files stay in each browser.

## Interior designer (auto-furnish in a style)

**Furnish & style…** in the room list (or **Furnish room…** on a selected room) opens the designer panel. Click a style and the plan and 3D view are furnished live underneath; try as many as you like, then **Keep this look** (one undo step) or **Cancel** / Esc to put everything back.

- **Styles:** Nordic, Cozy (hygge), Modern, Minimalist, Japandi, Industrial, Mid-century, Boho and Coastal. Each sets the sofa, armchair, rug, bedding and kitchen-front colours, the wood of tables, legs and frames (light oak, oak, white oak, walnut, black or white lacquer), cushion accents, round or rectangular tables, and signature pieces such as a wood stove (Cozy), open shelving (Industrial) or a sideboard (Mid-century).
- **How full:** *Essentials* (only what you need), *Balanced* or *Layered* (extra armchairs, floor lamps, rugs in every room, more plants). Each style starts at its own level.
- **Rooms:** the selected room, the current floor or all floors.
- **Furniture:** *Re-furnish* (new layout), *Fill empty* (keep rooms you furnished yourself) or *Recolour* (keep every piece where it is and only change colours and wood).
- **What you want:** chips for each room type in scope: desk, TV, reading chair, wardrobe, dresser, bookshelf, wood stove, guest bed (sofa bed), dining table, kitchen island and bathtub. Click once to ask for a piece (✓), twice to leave it out (✕), a third time to let the designer decide. A desk in a bedroom, for example, gets the best spot the designer can find: daylight from the side or a window in front, never the door behind you, 75 cm for the chair. The choices are saved on each room, so re-furnishing later keeps them.
- **Best layout and alternatives:** every room is laid out several ways (main pieces on another wall, the next-best spot, a bed one size smaller) and the layouts are ranked: your wishes count most, then the room's main pieces, and compromises such as a smaller bed cost points. The best one is shown first; **↻ Another layout** and **‹** step through the others.
- **Designer notes** say why each main piece is where it is (bed with the door in view, desk with side light, TV distance, walking space behind dining chairs) and which wishes or expected pieces (a coffee table, a dining table) did not fit and why.
- **Keeps what is built in:** when a plan is auto-traced, the kitchen units, island, toilet, shower, bathtub, basin and built-in wardrobes drawn on it are imported as *fixed* pieces in their drawn size and place (the review lists them; untick *Keep kitchens, baths and wardrobes drawn on the plan* to skip this). The designer never moves or removes them: it furnishes around them, adds no second kitchen or toilet, puts stools at a drawn island and only recolours kitchen fronts to the chosen style. Any piece can be marked or unmarked as *Fixed* in its properties.
- **Reads the brochure:** in an imported open plan the designer puts the kitchen on the wall nearest the printed "Køk." label, and when there is no floor for both a dining table and an island it uses the island as the place to eat (an alternative layout drops the island for a table instead).

The layouts follow common interior-design rules: the sofa goes on a solid wall with a good viewing distance, the coffee table 45 cm in front, a rug under the sofa's front legs and the TV 2–4 m away on the facing wall, with armchairs beside the table and a floor lamp at the arm. Main walkways stay 90 cm wide and door swings clear; beds get a solid headboard wall, nightstands, 60 cm on each side and a rug under the lower two thirds, and the bed moves off-centre when that is what makes room for a wardrobe. Dining tables keep 75–90 cm behind the chairs and get a pendant above; kitchens keep 1.1 m in front of the counters, and the fridge never stands in front of a window. Desks get daylight from the side, tall pieces stay off windows, plants go in the brightest corners, and pieces only go against real walls, never along the open side of an open-plan room. Stairs, radiators and your own bikes are never moved.

## Sunlight

Under **☀ Sunlight** in the Rooms tab, turn the arrow to where north is on the plan (the brochure's compass; the
Claude-chat import reads it as `north_deg` and sets it for you). The planner then finds each room's windows and
glazed doors on the outer walls, and a balcony's open sides, and gives each room the way it faces and its hours of
direct sun on 21 December, 20 March and 21 June, with the clock times (Copenhagen's latitude, Danish summer time).
*Horizon* is the height of the buildings opposite, in degrees: 5° is an open view, 15–20° a street of five-storey
blocks (in December the sun never climbs above 11°). With north set, the 3D views' daylight follows the real sun
for the chosen day (21 Dec, 20 Mar, 21 Jun or today) and the plan's north arrow turns with it. Code: `src/sun.ts`.

## Renovation budget

**🔨 Renovation budget** in the Rooms tab lists the usual jobs after buying a flat: a new kitchen, a new bathroom,
partitions taken down, a load-bearing wall opened up, wood floors sanded or replaced, painting, new electrics,
windows and radiators, plus your own lines. Quantities come from the plan (rooms, m², windows, and walls you mark:
select a wall and choose *Take it down* or *Open it up*; marked walls are drawn dashed red). Prices are rough
Copenhagen figures for tradespeople, moms included, as a low–high range per unit, with a buffer for surprises
(15 % by default). Code: `src/reno.ts`.

The Apartment analyzer shows both on the flat's case page (sent with the design's summary, `src/embed.ts`) and
counts the middle of the renovation budget as cash at purchase.

## Shopping list

**🛒 Shopping list** in the Rooms tab (and in the ••• menu) lists what is in the open design, on every floor, that you
don't have yet, with a price for each and a total. Tick *I have it* for what you own, here or in the panel of a selected
piece; of several of the same you say how many. That belongs to the home: it counts for every variant of the case, and
for everyone the case is shared with. *Copy list* gives it as text, with links.

- **Prices** are for the country you pick per case: Denmark (DKK), Spain or Estonia (EUR). Products *From shops* have the
  shop's own price there, with the day it was read, and a link to that country's page. They do not update by
  themselves. Other pieces have a rough range at their size and a link that searches IKEA; click a price to fill in your
  own. *My items* take the price from the product page when you read the link.
- Tables and desks bring the chairs they are drawn with. The kitchen, the bathroom, radiators and pieces marked *Fixed*
  come with the home unless you untick them. Bikes, cars, columns and stairs are left out, and so is delivery.
- Code: `src/shopping.ts` (what is counted), `src/shopping-ui.ts`, `src/prices.ts` (rough prices per kind: add new kinds
  here) and `buy` in `src/shops.ts` (shop prices per country).

## Photorealistic materials and light

The 3D views use photo-scanned PBR materials (colour, normal and roughness maps) from
[Poly Haven](https://polyhaven.com), all CC0. They are served from `public/tex/` and set up in `src/pbr.ts`:

- **Floors:** every floor finish (listed under *Floor finishes* above). Pine, strips, herringbone, dark tiles, hexagons, mosaic, terracotta, pebbles, the mat and two of the deckings, and the wall finishes other than brick, are made by `scripts/make-finishes.py`.
- **Walls and outside:** painted-plaster walls, red and yellow brick, black boards, slate roof, lawn.
- **Furniture:** oak, ash, walnut and white-oak veneers, upholstery linen, cotton bedding and wool rugs (tinted with the colour picked in the plan).

Leather, bouclé, knit, wicker, marble, travertine, limestone, brushed steel, pottery glaze, teak, fruit, bread and leaves are made by `scripts/make-textures.py` (give it names to make only those). The shapes of cushions, pillows and duvets come from Blender's cloth simulation: `scripts/make-cloth.py` writes them to `src/furn/cloth-data.ts`, and `src/furn/cloth.ts` fits them to each piece. Lighting comes from a real sky (Poly Haven HDRI `kloofendal_48d_partly_cloudy_puresky`, `public/hdri/`), which is also the sky behind the house outside, plus the sun.

- **While the camera or a piece moves** the 3D views draw plain frames, a little smaller when the computer cannot keep up. Walls and finishes are joined by material and kept until something about them changes. The scene is only drawn again after `invalidate()`, so call that when changing it outside `rebuild()`. **Once it stops**, `src/accumulate.ts` averages 36 pictures with the sun and sky light coming from slightly different directions: soft shadows, shade in corners and under furniture, clean edges. *Save image* saves that finished picture.
- **Look of the rooms** (*Interior* and *Walk*): `src/grade.ts` adds the last step of a photo, deeper shadows and slightly warmer tones, in the pass that does the tone mapping. Wood, leather and cloth get a faint drift in colour over each piece (`worn` in `src/furn/kit.ts`), so large parts don't look printed.
- **Light in the rooms** (*Interior*, *Walk* and *3D*, not *Exterior*): `src/roomlight-trace.ts` works out, in a worker, how daylight and lamps spread and bounce: the home becomes 5 cm cubes, rays go out from a grid of points, and the result goes to the materials as a three.js light probe grid (`src/roomlight.ts`, which also changes a few three.js shader parts). A first version shows within about a second, the finished one some seconds after a change. A material with `userData.lamp` (see `glow`, `shade` and `opal` in `src/furn/kit.ts`) lights the room from where it stands, so new lamps need no light of their own. Shiny things reflect the room the camera is in.
- **Walls, doors and windows** are in `src/three-walls.ts`.
- **Furniture** is in `src/furn/`: `kit.ts` has the materials and shapes, the other files the pieces by room, and `index.ts` the table of kinds. Texture coordinates are in metres and grain runs along V. Bikes are in `src/three-bikes.ts`.
- **The plan's furniture pictures** (`src/topview.ts`) are taken from those models, with shadows as separate pictures, and kept in the browser (IndexedDB). Raise `REV` there when models, materials or light change, or browsers keep showing the old ones. A plan being opened stays hidden until its floors and stored pictures are in place; a piece whose picture still has to be made shows a faint footprint, never the drawn symbol. The 3D view is covered in the same way until its materials have loaded.
- `npm run dev` and `/dev/gallery.html?v=3d` (or `v=top`) shows every piece at once; `&k=sofa,desk` picks some, `&looks` shows each of their finishes.

## Importing a brochure plan

Click **Import** and drop a PDF, an image or a screenshot (pasting works too). Phone screenshots of listings on boligsiden, nybolig, edc and similar sites work. The wizard finds the drawing and pre-selects the crop, which you can adjust. By default each import becomes **a new case**, so every listing gets its own model. You can also add it to the open case, as a new variant or as a floor of the open one. Then pick a method:

| Method | What it does |
|---|---|
| **Claude chat (no API key)** | Uses your Claude subscription instead of API credits. Click *Copy prompt* and *Copy image* (or *Download image*), paste both into a Claude chat (claude.ai, the desktop/mobile app or Claude Code) and paste Claude's JSON reply back into the wizard. The image is resized so no chat app rescales it, which keeps the pixel coordinates in the reply valid. |
| **AI extraction** | Sends the cropped image to Claude (`claude-opus-5-5` by default) and returns walls, openings, labelled rooms and the scale. Needs an Anthropic API key, which you enter in the wizard or in Settings. |
| **Trace (offline)** | Computer-vision tracing that runs entirely in the browser. It finds wall strokes and merges them into walls. It recognises doors by their swing arc and leaf (which also gives the hinge and swing side) and windows by the glazing lines. Glazed facades are closed across the window bands. Use the threshold and thickness sliders, then press *Detect*. It also reads the plan's labels with offline OCR (tesseract.js with the Danish model, self-hosted under `public/ocr`, no network needed). Room names (Stue, Køkken, Værelse, Bad…) name and type the rooms. Printed dimensions ("3,45m") are matched with the wall-to-wall spans through them to set the scale automatically. "H:2,59m" sets the ceiling height. Once the labels are read, the lettering is blanked out and the plan is traced again, so bold labels and dimensions don't turn into walls or openings. |
| **Underlay only** | Places the image under the plan so you can trace it by hand. |

**Scale:** the trace sets it from the printed dimensions when enough of them agree. Otherwise enter the gross floor area from the brochure (e.g. "Boligareal 134 m²") or click two points with a known distance. You can also recalibrate later with the calibrate tool. Alt+drag moves the underlay.

After the import, rename rooms if needed. Danish names set the room type automatically. Then use **Furnish & style…**, pick a style and switch to 3D.

### About the API key

The key is stored only in your browser's localStorage. It is sent directly from the browser to `api.anthropic.com`, using the SDK's `dangerouslyAllowBrowser` mode. That is fine for personal or local use, but don't deploy this publicly with a shared key.

## Bikes and bike storage

The *Bikes* category has a city bike, road bike, mountain bike, e-bike, kids bike, a box cargo trike, a Long John cargo bike and a child trailer. Each bike in the plan has:

- **Storage:** on the floor (kickstand), front wheel in a stand with the nose to the wall, hung vertically on a wall hook, flat against the wall on brackets, or hoisted to the ceiling. Changing it updates the plan footprint (a vertically hung bike takes about 0.6 × 1.0 m of floor), snaps the bike to the nearest wall and redraws the 3D model in that position with its hook, brackets, stand or pulleys. The cargo trike only goes on the floor.
- **Frame colour**, a **name** shown in the plan (e.g. "Anna's cargo bike") and, for wall storage, the height of the lowest point above the floor. Vertical bikes look best staggered: about 45 cm apart, alternating 10 and 35 cm off the floor.

The *Bikes* shelf also has storage and gear: a multi-slot floor rack, a single wheel stand, a wall hook, a hook rail, a horizontal wall bracket, a ceiling hoist, a repair stand, a tool wall, a helmet and gear rail, a wall shelf, an e-bike charging station, a floor pump, a gear locker and an outdoor bike shelter.

### My bikes

**Add my bikes…** (furniture tool, top of the list) stores your own bikes with their real measurements: wheelbase, wheel diameter, tyre width, handlebar width, frame size and rim depth. Presets with published geometry are included for the **Scott Speedster Gravel 20** (M/54) and the **Felt AR Advanced 2020** (56). Change the numbers if your frame size differs. Your bikes are placed like any item, are drawn to size in the plan and in 3D, and stay in sync when you edit them.

### Bike check

When a floor has bikes, the side panel shows a **Bike check**, and bikes with a problem are outlined in red. Select a bike to see its way out drawn as a green line. It checks:

- **Way out:** a route from the bike to the outside (or to the stairs on other floors) through door openings and between furniture, with room for the handlebars (half the bar width, at most 30 cm, on each side; the full width for cargo trikes and trailers).
- **Height:** a vertically hung bike must fit under the ceiling, and a hoisted bike must not hang below head height.
- **Handlebar clashes** between bikes hung side by side on the same wall: they need half of both bar widths between them, or heights staggered by 25 cm or more.
- **Overlaps** with furniture on the floor.

Rooms named *Skur*, *Udhus*, *Cykelrum* or *Garage* that are too small for a car get bikes on a wall, a helmet rail and a pump when you use *Furnish*.

## Real 3D models

To use your own or downloaded models instead of the built-in ones:

- Open the furniture tool and use **Import model files…** under *Real 3D models*. Select many `.glb` files at once. Files from the free Kenney *Furniture Kit* (CC0, from kenney.nl; use its GLB folder) are matched to items by file name, e.g. `loungeSofa.glb` → Sofa, `bedDouble.glb` → Double bed, `kitchenStove.glb` → Cooker. A file named after an item, such as `bike-city.glb` or `wood-stove.glb`, is used for that item.
- Or select an item and use **Upload .glb** in its *3D model* panel. **Turn model 90°** fixes models whose front faces the wrong way.

A model is scaled to the item's width, depth and height and is used for every item of that type in all projects. Bike models should be modelled along their length with the wheels on the ground; they are then hung or hoisted like the built-in bikes. Models are kept in this browser (IndexedDB), not in the project file. Use single-file `.glb` files: a `.gltf` that points to separate `.bin` or texture files is rejected.

## In the Apartment analyzer

Each flat's case page in the [Apartment analyzer](https://apartments.kontoro.app) shows its design from this planner: the plan, 3D, Interior and Exterior views, the rooms with their areas, and *Edit in Floor planner ↗*. A design belongs to a flat when its name is the flat's address, which the brochure import gives it; the case page can also link one by hand. The page links into the planner with:

- `#embed=<project id>`: a view-only planner for a frame (`src/embed.ts`). Nothing can be edited or saved, scrolling scrolls the page around it (pinch or Ctrl + scroll zooms), and it tells the page which designs there are (id, name, area, rooms) with `postMessage`, only to `*.kontoro.app` and localhost. It follows changes saved in another tab and synced from other devices.
- `#embed-shared=<project id>`: the same for a list of flats shared by link (the analyzer's `/s/<token>`). The page around it hands over the owner's designs with `postMessage`; they stay in memory, and this browser's own designs and account are not touched.
- `#open=<project id>` opens that design in the editor.
- `#new=<address>` starts the import wizard for a new design named after the address (or opens the design that already has that name).

The analyzer and the planner are both on kontoro.app, so the frame sees the designs saved in this browser and the signed-in account.

## Deploying (Cloudflare)

The app is served by a Cloudflare Worker with static assets (`wrangler.jsonc`). Everything a visitor stores stays in their own browser unless they sign in to sync: then projects, My items, My bikes and settings are also kept in the Worker's D1 database under their email (`worker/sync.js`).

- **From your computer:** `npm install`, `npx wrangler login` (opens the browser), then `npm run deploy`. It prints the `https://floor-planner.<your-subdomain>.workers.dev` address.
- **Automatic deploys from GitHub:** in the Cloudflare dashboard go to *Workers & Pages → Create → Import a repository*, pick this repository, and use build command `npm run build` and deploy command `npx wrangler deploy`. Each push to the chosen branch then deploys.

The Worker (`worker/index.js`) serves the built app and one small endpoint, `/api/fetch?url=…`, which reads shop pages, photos and 3D files for *My items* (browsers can't read other sites directly). It only answers the app itself, only fetches public http(s) addresses, only passes pages, images and 3D files, and caps downloads at 25 MB. `npm run dev` serves the same endpoint.

### Setting up sync (once)

1. **Resend:** make a free account at [resend.com](https://resend.com) (100 emails a day, 3,000 a month), add the domain `kontoro.app` under *Domains* and add the DNS records it shows in Cloudflare (*DNS → Records*) until Resend says *Verified*.
2. **API key:** in Resend, *API Keys → Create* with *Sending access*. In Cloudflare, open this Worker → *Settings → Variables and Secrets → Add*, type **Secret**, name `RESEND_API_KEY`, and paste the key. The codes come from `MAIL_FROM` in `wrangler.jsonc` (`login@kontoro.app`).
3. **Optional:** a secret `ALLOWED_EMAILS` (comma-separated) lets only those emails sign in. Without it anyone can sign in; each account can store up to 200 MB, and an address or a network can ask for at most 5 and 10 codes an hour.

The D1 database (`SYNC_DB`) is created by the first deploy and its tables on first use. Until steps 1–2 are done the app works as before; asking for a code shows why it could not be sent.

The Worker's `/api/auth/*` and `/api/sync*` endpoints (`worker/sync.js`, meant to be the same file as in the Apartment analyzer; sharing hooks into it through `ext`) handle the sign-in codes, an HttpOnly session cookie (180 days) and per-email documents. `npm run dev` has no sync; `npm run build && npx wrangler dev` runs it locally with a local database, printing the codes instead of emailing them.

### How cases are stored

Each variant is a project of its own, in storage and in sync (`project:<id>`), so older versions of the app and the Apartment analyzer keep working with them (`src/cases.ts`). All variants of a case have the case's name as their `name`; `variant` is the label, and `caseId` is the id of the case's first design (which has none itself). Designs named after the same flat's address are one case without a `caseId` too. Folders are one small document beside the projects (`src/folders.ts`, synced as `cases`), so filing a case does not count as an edit of its plans.

### Shared cases

*Share* (beside the variants, or ⋯ on a case) invites someone by email. They sign in with that address, join (from the link in the email, or under *My cases*), and the case with all its variants is in both accounts. Everyone in it can edit; only the owner can invite and remove people. Others' changes show within seconds while the case is open, and the faces on the button show who is in it right now.

- **The invitation email** links to `/#invited=<address>` (`src/join-ui.ts`): a page over the app that signs in with that address, joins and opens the case. A new visitor's untouched sample house is then not stored.
- **One copy** (`worker/share.js`): a shared case stays in the owner's account. `/api/sync` shows it to the people who joined and sends what they save to that copy. A new variant of the case (same `caseId`) is shared by itself. A project the owner moves to another case is not shared any more. Someone who is removed or leaves gets the projects as deleted.
- **Changes at the same time** (`src/merge.ts`) are merged per wall, opening, room and piece of furniture, value by value, against the version both started from (kept in the browser as `fp.base.<id>`). When two people change the same value, the one saved last stays. Undo only takes back your own changes.
- **Live** (`src/live.ts`, `worker/room.js`): people who have the case open are connected through a Durable Object, one per shared case, that passes on pointers, selections and changes that are not saved yet. These are only drawn over the plan (`store.asShown`), never stored; the change itself comes with the sync, which is asked for at once. In 3D, a move shows when the piece is dropped. Without the connection, changes still show within seconds.
- **My items and My bikes** used in a shared plan travel inside it (`own`), so everybody sees them. Imported `.glb` files do not: the others see the built-in shape.
- What other people write is cleaned of markup (`src/clean.js`), in the Worker and in the app.
- The app asks the server every few seconds while a shared case is open (`src/shares.ts`), and about once a minute otherwise.

### Adding projects from a script

`node scripts/add-to-account.mjs project.json --base https://<this app's address>` uploads project files straight into one account, so they appear under *My cases* on every signed-in device. Add `--variant-of <case name or project id> --variant "Studio"` to put a plan in an existing case as a variant. A plan that is replaced stays in its case. With `--as-is` instead of `--variant` it becomes the case's *Current state*, shown first. It authenticates with two Worker secrets: `IMPORT_TOKEN` (a long random string, at least 32 characters) and `IMPORT_EMAIL` (the account it writes to). The script sends `Authorization: Bearer <IMPORT_TOKEN>`, from the `SYNC_TOKEN` variable or added by a proxy. Without these secrets the token route is off.

## Development

```bash
npm install
npm run dev        # http://localhost:5173 (copies the OCR engine into public/ocr first)
npm run build      # typecheck + production build into dist/
npm test           # saving, syncing and sharing, and the plan's geometry
npm run preview
```

Stack: Vite + TypeScript, three.js, pdf.js and `@anthropic-ai/sdk`. There is no backend.
