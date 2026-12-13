# Jozi Taxi Rush

Browser driving game set in a compact recreation of Johannesburg CBD. Serve the contents of `dist` over HTTP. The game and original music run locally. Live radio uses broadcaster streams. Online driver standings use Cloudflare D1.

## Ses’fikile preview

This review branch opens directly in the Ses’fikile studio with chrome mesh wheels at standard height. The supplied 1344 × 858 image is the reference for the chrome version. Its lamp and vinyl details are sampled in local UV coordinates. The headlamps, body panels, glass, door, interior and wheels remain separate 3D surfaces. The wheel geometry is a dedicated 18-pair casting. The front three-quarter camera is fitted to the uploaded view while retaining the original wheelbase. Press V during the test drive, or select Photo mode while paused, to view the same vehicle on the street. Drag the taxi to rotate or tilt, or select a preset. The cabin has a front and a second-row camera. Use Concept to see the original single-angle art for the selected wheels. The opposite side, rear, underbody and interior details are interpretations. Vehicle proportions use the [Toyota SA Ses’fikile specifications](https://media.cdntoyota.co.za/spec-sheets/Haice-Ses-fikile.pdf). The exterior artwork is illustrative.

Test drive carries your wheel, suspension and day or night choice into free roam. It starts in the Bree rank lane with MTN selected on the GPS. Pause and select Return to studio to adjust the vehicle. Use the menu button for the regular game. The extra detail is restricted to the player’s Ses’fikile and the garage. Rank and traffic taxis retain the distance models.

### Build the review files

Run the following from the repository root with Node 20 or newer. The game itself is served directly from `dist`. Only the optional export tools need the two additional npm packages.

```sh
npm install --no-save esbuild @napi-rs/canvas
node tools/ses-bundle.cjs Sesfikile-Chrome.html
node tools/ses-export.cjs /tmp/Sesfikile.glb
blender -b --factory-startup --python-exit-code 1 --python tools/ses-blender.py
```

The single HTML includes game assets and uses a local driver profile. Server features are disabled in this file. Live radio stations still need connectivity. The model export defaults to factory height and chrome mesh wheels. Use `RIM=factory`, `RIM=sport` or `RIM=dish` and `DROP=street` or `DROP=low` when running the exporter to bake other options. The Blender 4.3+ script writes an editable studio and JPEG into /tmp. It hides the driver in the studio. See the script header for output path overrides.

### Verification

```sh
for test_file in tests/*.mjs; do node "$test_file" || exit 1; done
```

Open the offline HTML in a browser and check all seven angle buttons, the second row, opening and closing the door, both lights, all four rims, and all three heights. Check that Test drive carries the selected wheels and height to the road and that the pause menu returns to the preview.

## Version 10

The menu starts loading the driving assets, local music and dialogue. The loading screen waits for the city, vehicle pool, graphics setup and available audio before the clock starts. Live stations stream on request. The compact profile uses smaller textures and wheel meshes. Auto adjusts quality to measured frame times. The browser can still need time to build a new scene after a taxi change.

Drag horizontally and vertically in the 3D garage to inspect the roof, mirrors, doors and tailgate. Use the arrow keys to rotate or tilt and Home to restore the design angle. The eight concept sheets each show a single viewpoint with four different rims. Opposite sides, rear panels and the roof are interpretations. The marked Golf GTI uses an adapted hatchback rig with game-specific paint, insignia and equipment.

## Driving

Use W, A, S, D or the arrow keys to drive. Hold S or down to reverse. Press Space to brake, H to hoot, C to change camera, Tab for the route, R to reset the taxi and Escape to pause. Press G to choose a minibus, B for the sound system and N for the next track. Press V to freeze the action and rotate the camera for a photo. Drag or use the arrow keys, then save a PNG or press V again to resume. On touch screens, use the steering, horn and pedal controls. Keep left and stop at the yellow zones.

Slide your thumb across the steering buttons while holding the accelerator. Tap **Break after drop-off** while riders leave, or choose **Take a break** while stopped afterwards. Press T on a keyboard. A break freezes your shift until you resume.

Vehicles with any amount of body damage can reach 140 km/h in the simulation. The fictional speed fine is R40 after 2.5 seconds above 85 km/h, with a 45-second grace period. Red lights carry no player penalty. Petrol and diesel engine and exhaust sounds are synthesised from throttle, RPM and gear changes.

## Garage

Choose **Change taxi** or press G. The eight models have codes A to H. Wheel styles 01 to 04 are Factory, Chrome mesh, Black sport and Deep dish. **3D** shows the driving model and selected ride height. **Concept** loads the approved reference for that body and rim at factory height. The generated reference sheets show one angle. The rear, unseen side and cabin are modelled interpretations. The garage uses its own light and forecourt reflections. On the road, surroundings, damage and time of day change the finish.

Run `node tests/wheels.mjs`, `node tests/fitment.mjs` and `node tests/variants.mjs` for geometry and fitment checks. Run `python tools/bundle.py` to build the Cloudflare Pages archive and its private transfer manifest.

## Simulation

Each shift visits six stops. Completing each stop on time earns a R15 bonus, and each passenger delivered earns R18. These are game values. Late stops still count. The physics and traffic run in fixed steps of 1/60 second. Rendering uses locally bundled Three.js with WebGL 2, switching to a lower-resolution software rasteriser when unavailable.

Run `node tests/shift.mjs` to drive all six legs with simulated inputs. Run `node tests/routes.mjs` to check navigation from every street segment.

## Map references

The city uses a straightened two-way road grid for play. No Google imagery or tiles are included. The main streets and rank footprints are based on the [City of Johannesburg CBD map](https://eservices.joburg.org.za/cgis/ProductsAndServices/POI_JHB_CBD_A4.pdf) and the published aerial views of Jack Mincer and Metro Mall in figures 2 and 4 of the [Johannesburg Development Agency inner-city ranks report](https://www.jda.org.za/wp-content/uploads/2021/03/Inner-City-Ranks-Environmental-Specialists_AK_2021-03-02.pdf). The game aligns simplified building envelopes with this grid. Some building shapes, shopfronts, signals and traffic are simulated.

## Credits

Original taxi models, scenery, synthesised sounds and the two amapiano tracks Bree Bounce and After Hours. Six traffic models have been adapted from CC0 meshes. The list of donors and changes is in [openfleet-sources.txt](dist/openfleet-sources.txt). Building location data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The [originally derived dataset](dist/city3d-data.js) is available under the [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). See [full sources](dist/credits.html) for building references and additional textures. Generated title artwork. Three.js, Anton, Barlow and Barlow Condensed licence files are included in the distribution.

## Graphics

Pause and click **Graphics** to cycle through Auto, High and Performance. The choice is saved locally. Auto adjusts internal resolution in motion. High raises the pixel budget and keeps the full post-processing chain on WebGL 2. Performance uses a smaller target and skips bloom and screen-space occlusion.

The WebGL 2 renderer uses a moving reflection probe, directional shadows, atmospheric haze, depth-based contact shading, edge smoothing and a filmic highlight curve. It uses a half-float colour buffer where supported. The software renderer uses the same scene with a local sunlight depth map, photo-based sky and simpler materials. The city is an original interpretation. Shopfronts, number plates and vehicle details are illustrative.

The photographic-style artwork used on façades, vehicles and vegetation was generated for the game. Local textures also include adapted CC0 assets from Poly Haven.

- [Sunset JHB Central](https://polyhaven.com/a/sunset_jhbcentral) for the sky above the city
- [Urban Street 02](https://polyhaven.com/a/urban_street_02) for reflected street detail
- [Asphalt 02](https://polyhaven.com/a/asphalt_02), [Worn Asphalt](https://polyhaven.com/a/worn_asphalt), [Road Damaged Clean](https://polyhaven.com/a/road_damaged_clean) and [Concrete Pavement](https://polyhaven.com/a/concrete_pavement) for roads, pedestrian areas and taxi ranks

Run `node tests/graphics.mjs` to check that the build contains the local surface and panorama textures and that the render modules can load together.

## Newtown and the garage

Open the route map on the home screen and choose **Start in Newtown** to begin on Miriam Makeba Street. The first scheduled stop is Loveday Street. The longer approach has a 220-second allowance. Run `node tests/shift.mjs --newtown` with or without `--siyaya` to exercise this route.

The garage shares the drive models and lets you inspect eight playable minibus variants and four additional traffic cars and a JMPD patrol car. The street lighting and studio use different fourth-root encoded radiance textures. Reflections are supplemented with a local cube map in WebGL. Building elevations are inferred and the grid is adapted for the simulation. See dist/credits.html for asset sources.


## Road to Taxi Boss

The game saves the driver's wallet, fines, outstanding repairs, service, licence and fleet in this browser. A Johannesburg calendar day begins at midnight SAST. Check in to take a shift, then service the minibus after all six stops. Profit accounts for fines, repairs and servicing as incurred. The starting R250 float is excluded from income. Trips cost R90 in rental on a vehicle the driver does not own. Each other owned taxi earns R55 per completed run. The R2,500 owner’s licence unlocks after 50 completed shifts. All values and road rules are fictional gameplay mechanics.

In Free roam choose the Toyota Service bay on Lilian Ngoyi Street or follow Rissik north along a compressed M1 to Sandton. Streets, buildings, vendors, roadblocks and the dealership are designed for play. The eight minibus variants use two underlying body rigs. Shift times are accelerated. Choose the time or start an evening rush by default. Use B to tune to an online station and minus or plus to adjust volume. Dialogue credits are in dist/voices.txt.

## Production

Cloudflare Pages serves the files at the root of dist, excluding transfer.html. The advanced-mode worker handles /api/mageza using a D1 database bound as MAGEZA. The database creates its tables and index on first use. The local driver number is pseudonymous. Standings sum completed trip profit, excluding fleet income, from Monday 00:00 SAST. Requests check the browser origin, run ID, duration and score bounds. Results depend on client simulation and are intended for casual competition. Static copies use a local results fallback.

Use Node 24 to run tests/*.mjs including the SQLite tests. Set PERIOD=0 through 5 for the respective shift start times. The garage and Sandton tests exercise the actual traffic and collision code.

## Fleet customisation and registration

Driver profiles use a browser-generated identifier and a private nickname and business name. Keep the same browser and site data for access. The local simulation stores progress and taxi customisation. D1 associates the nickname, business and assigned role with a hashed installation identifier. Account roles are never accepted from the registration form.

Regular players start with an operator and can pay for an owner’s licence after 50 shifts. The server also offers a free licence draw after 50 verified completed shifts, with one new opportunity per additional completed trip. A regular driver gets a 0.5% chance. The verified admin has immediate Taxi Boss access from zero trips and can patrol with an empty fleet. The admin licence has no fee or draw. This role is checked against the worker identity and does not alter the local trip count, savings or permanent licence. Admin profit on a positive verified shift is multiplied by 100 after costs. This bonus is excluded from the weekly competition.

Press E once stationary to leave the taxi and again near a door to return. On foot use W and S to move, A and D to turn, and Space to run. Tap vehicle condition when damaged for Toyota directions or roadside assistance. The wash on Lilian Ngoyi Street costs R50. All prices are simulated. The garage saves each model’s rim design and ride height independently.

## Street service and competition

During a passenger shift, green dots mark commuters on the left who are facing the route ahead. Brake beside a waving person and press X or tap Pick up. They board through the sliding door, use a seat and pay R18 at the next scheduled stop. Street riders leave before the regular queue gets on. A driver may take a detour, but collecting on another route or in the wrong direction brings a marshal and costs R60 per pickup. The booked corridor stays fixed even when GPS recalculates. Free roam is off duty.

Choose 05:00 for quiet roads or 07:00 for peak traffic. The clock changes the sky, lighting and traffic as you drive. Marked JMPD cars respond to offences with beacons and a directional siren. Give upset drivers space. In Taxi Wars a clean, punctual arrival wins a point. Win the rank and at least one other stop for R45, or take all three for R75.

The driver scoreboard opens with L during a shift, from Pause or from the home screen. Today, This week and All time rank completed shifts by profit after costs. Rank bonuses count towards profit, while fleet income and admin perks stay separate. The daily view uses South African midnight. Older saved scores without day metadata remain in their weekly and all-time tables.

Every 200 completed drives count as three in-game months. A strike closes both ranks until the driver checks in for four seconds at Bree or MTN. Use Free roam and Strike preview to visit a strike without changing career progress.

Tap taxi condition after a collision. Choose roadside repairs or a tow to the workshop. First Help, On Call Road Assist, Joburg Towing and Gauteng Recovery have in-game call-out fees from R40 to R65. Repairs cost extra. Operator depictions, rules and prices are fictional gameplay. Return to route keeps passengers and the active stop.

Run `python tools/bundle.py` to generate the direct upload archive. Deploy only its contents to the existing Cloudflare Pages project with the MAGEZA production binding.

## Player analytics

Open Driver profile and Player analytics on the designated admin browser. The worker checks this role on each request. All submitted scores with day metadata contribute to completed trip totals. New optional activity sharing is off by default. Players can opt in during registration or change it from Driver profile. Profiles taking part appear by driver number, without nicknames, business names, IP address fields or map coordinates in the report.

A session starts with a drive and updates approximately every 40 seconds of play. Active means recent non-paused activity in the last 90 seconds. Returning counts drivers who played on multiple days in the selected window. Time, taxi, pickups and collision counts are client reports for gameplay analysis. The dashboard uses the last 1, 7 or 30 South African calendar days. The first activity write each day removes activity older than 30 calendar days. Score history is independent of the optional session log.

## Graphics and frame rate

Auto is the default for new drivers. It starts with lower rendering costs, then adjusts pixel count, shadows, reflections, vehicle detail and distant traffic based on measured frame times, even at rest. It leaves traffic physics, passenger demand, contacts, enforcement and scoring unchanged. In Pause, the graphics button cycles through Auto, Performance and High. A saved manual selection persists on this browser. Photo mode temporarily uses the high-detail settings.

### Cabin voices and insurance recovery

Pause and select Cabin voices to rotate through eleven spoken languages or choose one. English subtitles can be switched off separately. The driver is the fictional Sibusiso Dlamini. See dist/voices.txt for speech synthesis and pronunciation limitations. Marshals face approaching taxis and signal boarding at the six scheduled stops.

Traffic collisions dent both vehicles. The other vehicle leaves the traffic pool while an insurance truck loads it and drives away. Recovery takes 14 seconds of simulation time. Nearby trucks are rendered within the device detail budget. The player keeps control and can repair persistent cosmetic damage later.

### Fleet patrol

For regular drivers, Driver profile → Road to Taxi Boss → Fleet patrol becomes available after licensing and purchasing the first minibus. Admins use Driver profile → Taxi Boss → Fleet patrol or Buy a taxi. Prices, service requirements and savings after bills still apply. Choose the saloon or SUV, drive to a GPS stop and park to inspect the fleet. The visual escort and guards are companions. On-foot exploration is available. Up to 18 parked vehicles are displayed across the route. Boss wars is optional. Disputes use automatic sound and narrative events with no aiming or player attacks. The designated administrator is immune to evacuation in those events. Three fictional businesses can each be acquired once per saved career. Fleet ownership and acquisitions are saved locally. Verified admin bonuses require the online worker and do not change ranking.
