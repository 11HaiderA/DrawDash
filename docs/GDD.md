# DRAWDASH
## Complete Game Design & Technical Documentation
**Version:** 1.0  
**Project Type:** 2D Physics-Based Drawing Puzzle Game  
**Target Platform:** Android (`com.drawdash.game`)  
**Development Framework:** React Native 0.88 + Expo SDK 58  
**Primary Language:** TypeScript  
**Physics Engine:** Matter.js  
**Graphics Rendering:** React Native Skia  
**Development Environment:** Google Antigravity / Visual Studio Code  
**Distribution:** Google Play Store

---

# 1. PROJECT OVERVIEW

## 1.1 Game Introduction

DrawDash is a casual 2D physics-based puzzle game in which players draw lines and shapes using their fingers to guide a ball towards a designated target.

The main objective is to solve each puzzle through creativity, logical thinking and an understanding of basic physics.

The game uses realistic physics simulation, gravity, collision detection and player-generated objects.

Players must observe the level, understand the position of the ball and destination, draw a suitable path and watch the result.

The gameplay should be easy to understand but progressively challenging.

## 1.2 Core Game Concept

The entire game revolves around one primary mechanic:

**Draw a solution. Release your finger. Let physics do the rest.**

The player should be able to:

- Observe the ball and target.
- Draw lines and freehand shapes.
- Create dynamic physical objects that act as ramps (when braced), barriers, weights and levers.
- Release the first drawing to start the physics simulation immediately, and draw additional live strokes while physics continues running.
- Watch the ball and drawn objects interact with gravity and the static environment.
- Complete the level by getting the ball into the pink target cup or basket.

The game must support multiple possible solutions wherever the level design allows them.

## 1.3 Project Objectives

1. Develop an enjoyable physics puzzle experience.
2. Provide smooth and responsive drawing controls.
3. Implement realistic 2D physics.
4. Create attractive cartoon-style graphics.
5. Design progressively challenging levels.
6. Maintain consistent performance on Android devices.
7. Provide satisfying animations and sound effects.
8. Create a scalable architecture for adding future levels.
9. Prepare the application for Google Play publication.

## 1.4 Target Audience

- Casual mobile gamers.
- Children and teenagers.
- Puzzle enthusiasts.
- Players interested in creativity and problem-solving.
- People looking for short, relaxing gameplay sessions.

## 1.5 Game Design Philosophy

DrawDash must follow five principles:

1. Simple gameplay.
2. Beautiful presentation.
3. Responsive controls.
4. Fair level difficulty.
5. Satisfying feedback.

Avoid unnecessary mechanics that make the game confusing.

---

# 2. OFFICIAL VISUAL IDENTITY

## 2.1 Design Direction

DrawDash uses a playful, colorful, cartoon-style visual identity.

The overall appearance should resemble a clean digital notebook combined with a friendly physics playground.

The interface must feel:

- Modern.
- Bright.
- Friendly.
- Minimal.
- Premium.
- Consistent.

## 2.2 Official Color Palette

| Role | Color | HEX |
|---|---|---|
| Base Canvas | Pure White | #FFFFFF |
| Subtle Texture | Pale Ice Blue | #E6F3F5 |
| Primary Hero | Bright Sky Cyan | #00C4E6 |
| Secondary Hero | Bubblegum Pink | #FF549A |
| Environment | Deep Cerulean Teal | #008FA3 |
| Interactive Ink | Pure Black | #000000 |

### Color Usage

**Pure White — 60%**

- Gameplay background.
- Main screen backgrounds.
- Open drawing area.
- Modal backgrounds.

**Pale Ice Blue**

- Notebook-style lines.
- Subtle background patterns.
- Decorative doodles.
- Secondary surfaces.

**Bright Sky Cyan — 15%**

- Main ball.
- Primary buttons.
- Active interface elements.
- Progress highlights.

**Bubblegum Pink — 10%**

- Target cup or basket (walls and internal goal highlight).
- Star and celebration highlights.
- Important visual highlights and secondary UI accents.

> **Version 1.0 Scope Note:** Gameplay focuses strictly on the cyan ball, black dynamic ink, teal static environment, and pink target cup/basket. Collectibles and secondary characters are excluded from v1.0 gameplay to preserve simplicity.

**Deep Cerulean Teal — 10%**

- Platforms.
- Walls.
- Floors.
- Static obstacles.
- Headers and secondary controls.

**Pure Black — 5%**

- Player drawings.
- Character eyes.
- Important text.
- Icons and outlines.

The palette must remain consistent across all screens.

## 2.3 Typography

Typography should be rounded, friendly and readable.

Locked font selection:

- **Display Font:** **Fredoka** (`@expo-google-fonts/fredoka`) for the DrawDash logo, major headings, level numbers, and primary callouts.
- **Body Font:** **Nunito** (`@expo-google-fonts/nunito`) for instructions, descriptions, settings labels, and medium/semibold button copy.

Requirements:

- Load fonts via `expo-font` (runtime `useFonts` paired with `expo-splash-screen` during startup, and embedded via config plugin for native/release builds).
- Avoid excessively decorative fonts.
- Maintain consistent text sizes.

## 2.4 UI Components

All interface components should use a shared design system.

### Buttons

- Rounded corners.
- Clear labels.
- Consistent spacing.
- Smooth press feedback.
- Subtle shadows where appropriate.

### Cards

- Rounded surfaces.
- Clean white backgrounds.
- Minimal borders.
- Soft visual separation.

### Icons

- Simple and recognizable.
- Consistent stroke thickness.
- Black or teal for ordinary controls.
- Cyan and pink for selected states.

### Animations

- Smooth transitions.
- Short interaction feedback.
- No unnecessary bouncing.
- No excessive visual effects.

---

# 3. COMPLETE APPLICATION SCREEN STRUCTURE

DrawDash will contain the following core screens and modal/state overlays:

**Core Screens**
1. Native Splash Screen.
2. Animated Brand Introduction.
3. Main Menu.
4. Level Selection.
5. Gameplay.
6. How to Play.
7. Settings.

**Gameplay Overlays & System States**
8. Pause Menu (overlay).
9. Level Completed (overlay).
10. Level Failed (overlay).
11. Loading and Error States.

Every screen and overlay must have a clearly defined purpose.

---

# 4. NATIVE SPLASH SCREEN

## 4.1 Purpose

The splash screen is the first screen displayed when the application launches.

It introduces the DrawDash brand while the application initializes.

## 4.2 Visual Design

- Pure white background.
- DrawDash logo positioned centrally.
- Cyan and pink visual elements.
- A small animated bouncing ball.
- Minimal loading indicator.

## 4.3 Animation

Recommended sequence:

1. White background appears.
2. DrawDash logo fades in.
3. Cyan ball enters the screen.
4. Ball performs a small bounce.
5. Logo settles into position.
6. Main menu loads.

The animation should remain short and should never delay gameplay unnecessarily.

## 4.4 Technical Requirements

- Configure the native Android splash screen through `expo-splash-screen` (`SplashScreen.preventAutoHideAsync()` / `SplashScreen.hideAsync()`).
- Use the correct splash artwork and `#FFFFFF` background color.
- Avoid loading heavy assets during the initial animation.
- Load Fredoka and Nunito fonts and initialize essential local storage/audio services in the background before hiding the splash screen.
- Handle initialization failures gracefully.
- Avoid displaying a blank screen between startup and the main menu.

---

# 5. ANIMATED BRAND INTRODUCTION

After the native splash screen, the application may display a short branded transition.

## Visual Elements

- Animated DrawDash logo.
- Small cyan ball.
- Black drawing line.
- Pink target.

The animation should demonstrate the game's central concept.

The player should be able to reach the main menu quickly.

This introduction should not replay on every application launch unless intentionally configured.

---

# 6. MAIN MENU

## 6.1 Purpose

The main menu is the primary navigation screen.

It should immediately communicate what the game is and where the player should begin.

## 6.2 Layout

### Header

- DrawDash logo.
- Settings icon.

### Main Visual Area

- Animated cyan ball.
- Pink target.
- Small decorative drawing elements.
- Subtle notebook-style background texture.

### Primary Action

Large PLAY button.

### Secondary Actions

- Level Selection.
- How to Play.
- Settings.

## 6.3 Button Behavior

**PLAY**

Opens the next unlocked level or resumes the player's current progression.

**LEVELS**

Opens the level-selection screen.

**HOW TO PLAY**

Displays gameplay instructions.

**SETTINGS**

Opens application settings.

## 6.4 User Experience Requirements

- The Play button must be visually dominant.
- Navigation should be straightforward.
- Avoid unnecessary menu items.
- Maintain comfortable touch-target sizes.
- Remember the player's progression.

---

# 7. LEVEL SELECTION SCREEN

## 7.1 Purpose

Allow players to view and access available levels.

## 7.2 Level Organization

The initial release contains 60 levels divided into three worlds.

### World 1 — Playground

Levels 1–20.

Introduces basic drawing and gravity.

### World 2 — Challenges

Levels 21–40.

Introduces more challenging paths, slopes and fixed obstacles.

### World 3 — Mastermind

Levels 41–60.

Combines previously introduced mechanics.

## 7.3 Level States

Every level must have one of the following states:

**Locked**

The level cannot be accessed yet.

**Unlocked**

The level is available to play.

**Completed**

The player has successfully completed the level.

**Perfectly Completed**

The player has achieved the maximum star rating.

## 7.4 Level Card Information

Each level card should display:

- Level number.
- Completion state.
- Earned stars.
- Locked indicator where applicable.

## 7.5 Navigation

- Scroll vertically through available levels.
- Organize levels by world.
- Use clear world headings.
- Highlight the current unlocked level.
- Prevent access to locked levels.

---

# 8. GAMEPLAY SCREEN

## 8.1 Main Purpose

The gameplay screen is the most important screen in DrawDash.

It contains the physics simulation and drawing interaction.

The interface must prioritize the playable area.

## 8.2 Layout Structure

### Top Header

- Current level number.
- Ink meter (showing **Active ink** in the world, cumulative **Attempt ink**, stroke count, and 1–3 star thresholds).
- Pause button.

### Main Physics Playground

- White background.
- Subtle ice-blue notebook texture.
- Cyan ball.
- Physical pink target cup/basket with internal sensor zone.
- Teal static platforms, walls, and obstacles.
- Black player-generated dynamic drawings.

### Bottom Controls

- Restart.
- Undo.

> **Version 1.0 Note:** Hints are excluded from v1.0. The gameplay controller and level schema remain extensible to support a future ghost-stroke hint overlay.

The gameplay area should occupy most of the available screen.

## 8.3 Player Interaction

The player should be able to draw using a finger.

Drawing and live simulation process:

1. Level loads in `READY` with the ball stationary at its spawn position.
2. Player touches the drawing area and moves their finger to preview a continuous black ink path.
3. Player releases the finger on the **first** stroke: the drawing immediately becomes a dynamic physical body and the physics simulation begins (`SIMULATING`).
4. While physics is running, the player may touch and draw **additional strokes** at any time; starting or dragging a new stroke **must not pause** the physics simulation.
5. Upon releasing each subsequent stroke, that stroke immediately becomes a live dynamic physical body.
6. **Undo** removes only the most recently created player drawing from the physics world without rewinding the ball or restarting physics.
7. **Restart** resets the entire level—ball, physics world, ink meter, and all player drawings—back to `READY`.

## 8.4 Drawing Requirements

The drawing system must:

- Track finger movement and convert screen touch coordinates into logical playfield coordinates (`400 × 700`).
- Capture drawing coordinates within logical playfield bounds.
- Display smooth lines during both active finger preview and live simulation.
- Support connected paths and freehand shapes.
- Detect invalid or excessively small drawings.
- Convert valid drawings into dynamic compound physics bodies upon release.
- Prevent drawings outside the allowed play area or over navigation controls.
- Reject any stroke that penetrates the ball, pink target cup interior, or deep obstacle/wall cores (without automatic clipping or modifying the original player drawing coordinates), while allowing slight non-destructive surface contact on teal platforms (**6 logical units**) and outer pink cup walls/rims (**5 logical units**) so players can brace ramps securely.
- Refund (do not deduct) Active ink or Attempt ink for rejected strokes, and provide subtle visual plus optional haptic feedback (`expo-haptics`).

### Recommended Drawing Behavior

Use black ink with rounded line caps and joins.

The drawing should look like a smooth marker stroke.

Avoid sharp visual edges unless the physics representation requires them.

## 8.5 Drawing Constraints

Initial locked configuration:

- Allow multiple drawings per attempt (live multi-stroke).
- Maintain two separate Ink Meter measurements:
  - **Active ink:** total logical length of currently active player drawings in the world.
  - **Attempt ink:** cumulative logical length of all drawings created during the current attempt, including undone drawings.
- **Undo** removes the most recent player drawing (reducing Active ink) **without refunding Attempt ink**.
- Star scoring uses **Attempt ink** (and stroke count) against configurable level-specific thresholds.
- Rejected invalid strokes (too small or penetrating ball/target/obstacles) **must not consume Active ink or Attempt ink**.
- Allow players to complete a level even if they exceed the recommended ink budget (awarding 1 star upon completion).
- Enforce technical safety limits (minimum stroke length, path simplification, per-stroke vertex cap, and maximum active dynamic bodies) to preserve stable 60 FPS performance.
- Remove all player drawings and reset both Active ink and Attempt ink on **Restart**.
- Prevent drawing over important navigation controls.

Star thresholds and recommended ink budgets are configurable per level.

---

# 9. PHYSICS SYSTEM

## 9.1 Physics Engine

Use Matter.js as the initial physics engine, driven by a fixed-timestep simulation loop so physics behavior remains deterministic across device refresh rates.

The physics engine is responsible for:

- Gravity.
- Velocity and angular momentum.
- Collision detection and contact resolution.
- Friction and restitution.
- Static teal environment objects (platforms, walls, floors, obstacles, and target cup walls).
- Dynamic player-generated objects (all player-drawn strokes).
- Target sensor overlap detection.

## 9.2 Ball Object

The main ball should use a circular physics body.

Visual properties:

- Bright cyan color.
- Smooth rounded appearance.
- Subtle highlight.
- Clean outline where necessary.

Physics properties:

- Mass.
- Density.
- Friction.
- Restitution.
- Velocity.
- Angular behavior.

The ball should behave consistently across levels.

## 9.3 Gravity

Gravity pulls the ball and all dynamic player drawings downward.

The gravity strength should be configurable.

Avoid making the ball fall too quickly or move unnaturally slowly.

### Initial Physics Tuning Hypotheses (Configurable Constants)

The following starting hypotheses are centralized in configurable physics constants and will undergo final tuning and validation during Phase 3:

| Parameter | Initial Hypothesis | Notes |
|---|---|---|
| Ball radius | `12–16` logical units | Balanced for `400 × 700` playfield legibility and cup entry |
| Drawing thickness | `6–8` logical units | Rendered marker width and capsule collider thickness |
| Gravity Y | `0.8–1.0` | Downward pull for natural, readable falling speed |
| Ball restitution | `0.3–0.5` | Controlled bounce without erratic rebounding |
| Out-of-bounds margin | `150` logical units | Margin outside `400 × 700` triggering auto-fail |
| Platform contact tolerance | `6` logical units | Tuned surface-bracing allowance on teal platforms without deep penetration |
| Target wall contact tolerance | `5` logical units | Surface-bracing allowance on outer pink cup walls/rims (cup interior remains strictly forbidden) |
| Target stability duration | `400 ms` | Continuous dwell inside cup sensor before win triggers |

## 9.4 Collision Detection

The engine must detect collisions between:

- Ball and dynamic drawn strokes.
- Ball and static teal platforms, walls, and obstacles.
- Ball and physical pink target cup/basket walls.
- Dynamic drawn strokes and static teal environment objects (enabling braced ramps, bridges, wedges, and levers).
- Dynamic drawn strokes with each other.
- Ball and the target's internal sensor zone (`isSensor: true`).

Collision handling must remain stable and predictable, including when dynamic strokes are added mid-simulation or removed via **Undo**.

## 9.5 Drawing-to-Physics Conversion

Every valid player drawing must be converted into a **dynamic** Matter.js rigid body (with mass, gravity, collision, and rotation) immediately upon finger release.

The system should:

1. Receive screen touch coordinates and convert them into `400 × 700` logical playfield coordinates.
2. Remove unnecessary duplicate points and reject excessively small strokes (consuming no ink).
3. Simplify overly complex paths (preserving shape fidelity while bounding segment count).
4. Run a penetration check against the ball, pink target cup interior/walls, and static teal obstacles:
   - Use a **6-logical-unit** surface-contact tolerance on teal platforms and a **5-logical-unit** tolerance on outer pink cup walls/rims so players can brace ramps securely against obstacles and the cup rim without falling.
   - Do **not** modify or clip the original player drawing coordinates.
   - If any part of the stroke penetrates the ball, cup interior cavity, or deep core of static obstacles beyond tolerance, **reject the entire stroke** (consume no Active or Attempt ink, and trigger subtle visual + optional haptic feedback).
5. Generate a dynamic compound body from rounded segment capsules (`Body.create({ parts, isStatic: false })`) with consistent density, friction, and restitution so open lines, hooks, weights, and closed shapes rotate and collide predictably without concave decomposition failures.
6. Add the resulting dynamic body to the physics world immediately without pausing the active simulation, and record its length in both Active ink and Attempt ink.
7. Render the stroke using the body's live logical position and rotation (`position`, `angle`) mapped cleanly to screen coordinates so visuals always stay locked to the physics body.

A smooth visual drawing should not produce unpredictable collisions, seam snagging, or tunneling.

## 9.6 Physics Performance

- Maintain stable fixed-timestep simulation updates.
- Avoid unnecessary physics bodies by simplifying strokes into bounded compound bodies.
- Cap maximum active dynamic bodies to prevent performance degradation.
- Safely remove bodies from the world on **Undo** and clear collision/sensor state cleanly.
- Remove all dynamic bodies on **Restart** or level exit.
- Keep physics calculations separate from ordinary UI rendering.
- Handle device performance differences cleanly.

---

# 10. WIN DETECTION SYSTEM

## 10.1 Objective

A level is completed when the ball enters and settles inside the designated pink target cup or basket.

## 10.2 Target Architecture & Detection Requirements

The target consists of:

- **Physical Pink Cup/Basket Walls:** Static Bubblegum Pink (`#FF549A`) left wall, bottom floor, and right wall forming an open-top container that physically catches and holds the ball.
- **Internal Sensor Zone:** A non-solid Matter.js sensor (`isSensor: true`) positioned inside the cup/basket interior.

The win detector must check:

- Whether the ball is overlapping the internal sensor zone.
- Whether the ball remains stably inside the sensor zone for approximately **400 ms** continuously (resetting the dwell timer if the ball bounces out before 400 ms).
- Whether the level is currently in `SIMULATING` (or live drawing during `SIMULATING`) and has not already been marked `COMPLETED`.

Using a physical cup plus a 400 ms sensor dwell timer prevents accidental edge grazes and duplicate completion events.

## 10.3 Success Behavior

When the 400 ms target dwell check succeeds:

1. Guard against duplicate completion triggers and transition immediately to `COMPLETED`.
2. Stop accepting new drawings.
3. Freeze or safely stop the physics simulation.
4. Trigger the success animation.
5. Play the completion sound.
6. Calculate the star reward from the ink meter (total length and stroke count).
7. Save the completion state and best star rating.
8. Display the level-completed overlay.

---

# 11. LEVEL FAILED SYSTEM

A level automatically fails only when the ball:

- Falls outside the logical playable area bounds (out-of-bounds detection using a configurable **150-logical-unit** margin outside `400 × 700`).

The system **must not** automatically fail a stationary or stuck ball inside the playfield:

- If the ball remains stationary or inactive outside the target for approximately **8 seconds**, optionally display a gentle, non-intrusive **Restart** suggestion (for example, a subtle highlight or prompt) while keeping the player fully in control to draw additional strokes, use Undo, or tap Restart manually.
- The initial version must not punish players with lives or energy restrictions.

## Failed Screen

Display:

- Friendly failure message.
- Retry button.
- Home button.

The retry button should immediately restart the current level.

The failure animation should be friendly rather than frustrating.

---

# 12. LEVEL COMPLETED SCREEN

## 12.1 Visual Design

Use:

- White background.
- Cyan and pink accents.
- Star animation.
- Small celebration particles.
- Rounded buttons.

## 12.2 Content

Display:

- LEVEL COMPLETED heading.
- Three-star reward area.
- Completion message.
- Replay button.
- Next Level button.
- Home navigation.

## 12.3 Animation Sequence

1. Background appears.
2. Success message enters.
3. Stars animate into position.
4. Celebration particles appear.
5. Buttons become available.

The animation must be smooth and reasonably short.

## 12.4 World 3 / Level 60 Completion Finale

Completing Level 60 triggers a special game-completion finale variant instead of a standard Next Level flow:

- **Visuals & Animation:** Golden trophy animation, cyan (`#00C4E6`) and pink (`#FF549A`) fireworks, and a three-star celebration.
- **Heading:** `YOU DID IT!`
- **Message:** `You're a DrawDash Master!`
- **Actions:** `Replay` and `Home` options.

---

# 13. STAR AND REWARD SYSTEM

The reward system uses a maximum of three stars per level, driven directly by the **Ink Meter**.

## Ink Tracking & Evaluation Criteria

- Every level includes an **Ink Meter** maintaining two separate measurements in logical playfield units (`400 × 700`):
  - **Active ink:** total length of currently active player drawings in the physics world.
  - **Attempt ink:** cumulative length of all valid drawings created during the current attempt, including drawings later removed with **Undo**.
- **Undo** removes the latest drawing (decreasing Active ink) **without refunding Attempt ink**.
- Rejected invalid strokes (too short or penetrating existing bodies) **do not add to Active ink or Attempt ink**.
- Star scoring evaluates **Attempt ink** (plus stroke count) against configurable level-specific thresholds:
  - **3 Stars:** Level completed within the optimal Attempt ink and stroke-count threshold.
  - **2 Stars:** Level completed within the standard Attempt ink and stroke-count threshold.
  - **1 Star:** Level completed above the 2-star threshold (including when exceeding the recommended ink budget).

## Fairness & Progression Rules

- Players are **never blocked from finishing a level** if they exceed the recommended ink budget; completing the level always awards at least **1 star**.
- Thresholds are configured per level and playtested for fairness.
- Replaying a level never reduces the player's previous best score; the system always retains the highest achieved star rating.

---

# 14. PAUSE MENU

## Purpose

Allow players to pause gameplay without losing their current progress.

## Available Actions

**RESUME**

Return to the current level.

**RESTART**

Restart the level from its initial state.

**HOME**

Return to the main menu after confirming the action if necessary.

**SOUND**

Enable or disable sound effects.

The pause menu should use a clean white card with cyan and teal controls.

The physics simulation must stop while the game is paused.

---

# 15. HOW TO PLAY SCREEN

The tutorial should teach the game through short visual instructions.

## Tutorial Steps

### Step 1 — Observe

Show the ball and the target.

Explain that the objective is to guide the ball into the target.

### Step 2 — Draw

Demonstrate finger drawing.

Show a black line appearing on the screen.

### Step 3 — Release

Explain that the drawing becomes a physical object.

### Step 4 — Watch

Show the ball rolling or falling along the drawn path.

### Step 5 — Complete

Show the ball entering the pink target.

Display a success animation.

The tutorial should be interactive where possible.

Keep the instructions short and easy to understand.

---

# 16. SETTINGS SCREEN

## Available Settings

### Music

Enable or disable background music.

### Sound Effects

Enable or disable gameplay sound effects.

### Haptic Feedback

Enable or disable supported vibration feedback.

### Other Information

- **Privacy Policy:** Placeholder URL slot in v1.0 prototype (to be populated before Google Play submission; no invented URLs).
- **App Version:** `1.0.0`.
- **Credits:** `DrawDash Development Team` (temporary v1.0 placeholder).
- **Support Information:** Placeholder support email slot in v1.0 prototype (no invented contact details).

Settings must be saved locally and restored when the application restarts.

Avoid complicated settings that ordinary players do not need.

---

# 17. AUDIO SYSTEM

Audio is an important part of the player experience.

## Required Sound Effects

| Event | Sound |
|---|---|
| Button Press | Soft click |
| Drawing | Subtle marker sound |
| Ball Movement | Optional light rolling sound |
| Collision | Soft impact |
| Target Entry | Positive success sound |
| Level Completion | Cheerful celebration |
| Level Failure | Gentle failure sound |
| Star Reward | Short reward sound |

Use `expo-audio` (the modern Expo SDK 58 audio module, replacing legacy `expo-av`) for low-latency SFX and looping music playback.

## Background Music

Use cheerful, relaxing and playful background music.

Requirements:

- Seamless looping.
- Moderate volume.
- No distracting instruments.
- Separate volume control.
- Respect the user's mute settings.

All audio assets must be properly licensed or original.

---

# 18. ANIMATION SYSTEM

DrawDash should use smooth animations without compromising gameplay performance.

## Required Animations

### Ball

- Rolling.
- Falling.
- Bouncing.
- Collision feedback.
- Target-entry animation.

### Drawing

- Smooth stroke rendering.
- Drawing appearance animation.
- Optional subtle ink effects.

### Interface

- Button press feedback.
- Screen transitions.
- Modal entry and exit.
- Level card selection.

### Rewards

- Star appearance.
- Celebration particles.
- Success message.
- Next-level transition.

Animations should be consistent and not excessively long.

---

# 19. LEVEL DESIGN SYSTEM

## Initial Content

The first release contains 60 handcrafted levels.

### World 1: Playground — Levels 1–20

Learning objectives:

- Understanding gravity.
- Drawing simple lines.
- Creating slopes.
- Guiding the ball.
- Learning the target area.

### World 2: Challenges — Levels 21–40

Learning objectives:

- Navigating gaps.
- Using fixed obstacles.
- Drawing more precise paths.
- Understanding momentum.
- Combining previous mechanics.

### World 3: Mastermind — Levels 41–60

Learning objectives:

- More complex paths.
- Multiple drawing segments.
- Combining obstacles and slopes.
- More demanding spatial reasoning.
- Solving challenging combinations.

## Level Design Requirements

Each level must contain:

- Unique level identifier.
- Ball starting position and physics configuration.
- Pink target cup/basket position, dimensions, and internal sensor bounds.
- Static teal environment objects (platforms, walls, obstacles).
- Gravity configuration.
- Ink meter star thresholds (recommended ink budget, max length/stroke tiers for 2 and 3 stars) and safety body limits.
- Optional reserved field for a future ghost-stroke hint path (unused in v1.0).

Because player drawings are **dynamic** bodies, levels must be designed and tested around gravity-affected solutions (braced ramps, levers, wedges, counterweights, and barriers). Every level must be manually tested before publication to avoid impossible or unintentionally frustrating puzzles.

---

# 20. GAME STATE MANAGEMENT

The game must have clearly defined states.

## Main States

**INITIALIZING**

Application services and assets are being prepared.

**MENU**

Player is on the main menu.

**LEVEL_SELECT**

Player is viewing available levels.

**READY**

The selected level has loaded; the ball is stationary and waiting for the player's first stroke.

**SIMULATING**

The physics engine is running continuously (entered as soon as the player releases their first stroke). While in `SIMULATING`, the player can simultaneously preview and release additional strokes without pausing physics.

**PAUSED**

Gameplay and physics simulation are suspended; drawing input is disabled.

**COMPLETED**

The ball remained inside the target sensor for 400 ms; simulation stops and completion rewards are shown.

**FAILED**

The player has failed the current attempt.

> **Live Drawing Overlay Note:** Active finger input (`isDrawingPreview`) operates concurrently over `READY` (for the initial stroke) and `SIMULATING` (for all subsequent strokes) rather than halting physics in a blocking `DRAWING` state.

## State Transition Requirements

- Only valid transitions should be allowed (`READY -> SIMULATING` on first stroke release; `SIMULATING -> PAUSED/COMPLETED/FAILED`; `PAUSED -> SIMULATING` or `READY` on restart).
- Starting or dragging a new stroke during `SIMULATING` must **not** pause the physics engine.
- The player must not draw while in `PAUSED`, `COMPLETED`, or `FAILED`.
- The player must not trigger success multiple times.
- **Undo** removes only the latest dynamic stroke body during `SIMULATING` without resetting the ball or pausing physics.
- **Restart** resets the ball, physics world, ink meter, and all player drawings back to `READY`.
- Leaving a level must clean up all physics bodies and listeners.

---

# 21. LOCAL DATA AND SAVE SYSTEM

The first release should work without requiring a user account.

Use `@react-native-async-storage/async-storage` for local persistent storage of player progress and settings.

## Data to Store

- Highest unlocked level.
- Completed levels.
- Best star ratings.
- Music preference.
- Sound preference.
- Haptic preference.
- Tutorial completion.
- Optional gameplay statistics.

## Save Requirements

- Save progress after successful completion.
- Preserve the best star rating.
- Restore progress after application restart.
- Handle missing or corrupted save data.
- Use a versioned save-data format.
- Avoid resetting progress during application updates.

A cloud-save system is not required for the initial release.

---

# 22. TECHNICAL ARCHITECTURE

## Main Technology Stack (Expo SDK 58 Verified)

| Technology | Package / Version Baseline | Responsibility |
|---|---|---|
| React Native | `0.88` (New Architecture) | Application interface |
| TypeScript | Strict TypeScript | Game logic and application structure |
| Expo | **Expo SDK 58** (installed via `npx expo install`) | Development, native config, and Android builds |
| Navigation | `expo-router` | File-based screen navigation and overlays |
| Physics Engine | `matter-js` (`@types/matter-js`) | Fixed-timestep 2D physics simulation |
| Game Rendering | `@shopify/react-native-skia` | 60 FPS canvas rendering (ball, notebook grid, strokes, particles) |
| Gestures | `react-native-gesture-handler` | Responsive touch capture for live drawing |
| Animations | `react-native-reanimated` | Shared-value physics sync and UI transitions |
| Local Storage | `@react-native-async-storage/async-storage` | Versioned progress and settings persistence |
| Audio | `expo-audio` | SFX and looping background music |
| Haptics | `expo-haptics` | Optional tactile feedback (buttons, wins, rejected strokes) |
| Splash & Fonts | `expo-splash-screen`, `expo-font`, `@expo-google-fonts/fredoka`, `@expo-google-fonts/nunito` | Branded launch and Fredoka/Nunito typography |

> **Dependency Rule:** All Expo and React Native packages must be installed using `npx expo install <package>` against Expo SDK 58 so exact SDK-compatible versions are resolved automatically. Do not substitute alternative navigation, storage, audio, or font libraries without approval.

## Architecture Modules

### Application Module

Responsible for application initialization (`expo-splash-screen`, Fredoka/Nunito font loading) and `expo-router` navigation.

### UI Module

Responsible for screens, buttons, cards and menus.

### Gameplay Module

Responsible for controlling the active game session, state transitions, Active/Attempt ink tracking, Undo/Restart orchestration, target 400 ms dwell win detection, out-of-bounds failure detection, and optional ~8 s inactivity restart prompt.

### Drawing Module

Responsible for screen-to-logical (`400 × 700`) coordinate mapping, concurrent touch input, live stroke preview, path simplification, penetration rejection (without auto-clipping or ink deduction), and stroke length/count tracking (with schema extensibility for future ghost-stroke hints).

### Physics Module

Responsible for the fixed-timestep Matter.js world in `400 × 700` logical coordinates, gravity, ball, static teal environment, pink target cup walls/sensor, dynamic compound stroke bodies, and safe body removal on Undo.

### Level Module

Responsible for loading `400 × 700` logical level definitions, obstacle/cup geometries, and Attempt ink star thresholds.

### Progress Module

Responsible for Attempt-ink star scoring, unlocked levels, and versioned `@react-native-async-storage/async-storage` persistence.

### Audio Module

Responsible for `expo-audio` music and sound effects plus `expo-haptics` tactile feedback.

### Animation Module

Responsible for transitions and visual effects.

These modules should remain independent wherever practical.

---

# 23. PROJECT ORGANIZATION

The application should use a clean, modular project structure.

Recommended areas:

- Application entry (`expo-router` `app/` routes) and Expo SDK 58 configuration.
- Navigation (`expo-router`).
- Screens.
- Reusable UI components.
- Gameplay controller.
- Drawing system.
- Physics system.
- Level definitions.
- Progress and storage.
- Audio assets.
- Image assets.
- Fonts.
- Animations.
- Utilities.
- Testing resources.

Avoid placing the entire application inside one large screen or component.

Separate gameplay logic from presentation logic.

---

# 24. PERFORMANCE REQUIREMENTS

DrawDash must run smoothly on ordinary Android smartphones.

## Performance Objectives

- Target 60 FPS on supported devices.
- Responsive drawing input.
- Smooth ball movement.
- Stable physics calculations.
- Fast screen transitions.
- Minimal unnecessary re-rendering.
- Controlled memory usage.
- No continuous accumulation of unused physics objects.

## Optimization Requirements

- Avoid unnecessary React component updates during every physics frame.
- Keep high-frequency simulation updates separate from ordinary UI state.
- Reuse static assets.
- Limit drawing complexity.
- Remove inactive physics bodies.
- Optimize images and audio files.
- Test on both lower-end and higher-end Android devices.

---

# 25. RESPONSIVE DESIGN

The game must support different Android screen sizes.

Requirements:

- Portrait orientation.
- Different aspect ratios.
- Small and large displays.
- Different screen densities.
- Safe areas around system navigation (`react-native-safe-area-context`).
- Properly scaled buttons.
- Consistent gameplay proportions.

## Locked Logical Playfield & Coordinate Mapping

- **Fixed Logical Playfield:** `400 × 700` logical units.
- **Uniform Scaling:** Compute scale as `Math.min(availableWidth / 400, availableHeight / 700)` inside the safe area (between header and bottom controls).
- **Centering & Margins:** Center the `400 × 700` playfield within the safe area and extend the `#E6F3F5` notebook texture seamlessly into any unused horizontal or vertical margins.
- **Touch Coordinate Conversion:** Convert raw screen touch coordinates to logical coordinates via `(screenX - offsetX) / scale` and `(screenY - offsetY) / scale`.
- **Single Source of Truth:** All level definitions, ball spawn, pink cup geometry, static teal obstacles, and Matter.js physics run exclusively in `400 × 700` logical coordinates so screen dimensions never alter gameplay behavior.

---

# 26. ACCESSIBILITY AND USABILITY

The game should be comfortable for a broad audience.

Requirements:

- Large touch-friendly controls.
- Clear text.
- Strong visual distinction between objects.
- Avoid relying on color alone to communicate important states.
- Optional haptic feedback.
- Adjustable or disabled sound.
- Respect reduced-motion preferences where practical.
- Avoid extremely small icons.
- Provide understandable instructions.

---

# 27. ADS AND MONETIZATION

Version 1.0 prioritizes gameplay quality, child safety, and privacy:

- **Zero advertising SDKs and zero analytics SDKs in v1.0.**
- No advertisements during active gameplay, drawing, or animations.
- No mandatory purchases or energy restrictions.
- Optional rewarded ads are deferred beyond v1.0; any future monetization must strictly comply with Google Play policies and Google Play Families Policy requirements.

---

# 28. SECURITY, PRIVACY, AND CHILD SAFETY

Because the declared target audience includes children and teenagers (Section 1.4), the initial release is designed with strict privacy and **Google Play Families Policy** compliance in mind:

- No account creation or login.
- No personal data collection, tracking, or behavioral profiling.
- Zero third-party advertising or analytics SDKs in v1.0.
- Local-only storage (`@react-native-async-storage/async-storage`) for progress and preferences.
- Do not expose private application data.
- Use trusted, properly licensed assets (including Fredoka and Nunito via `@expo-google-fonts`).
- Provide a clear Privacy Policy URL and accurate Google Play Data Safety & Families Policy declarations prior to publication.
- Review all third-party SDKs before release.

---

# 29. TESTING STRATEGY

Testing must take place throughout development.

## Gameplay Testing

- All level layouts, touch conversions, and physics simulations operate accurately within the `400 × 700` logical playfield across varied Android aspect ratios.
- Ball and dynamic player drawings both respond consistently to gravity and collisions.
- Physics simulation starts immediately upon releasing the first stroke.
- Drawing additional strokes during `SIMULATING` does not pause physics, and each released stroke immediately enters the world as a dynamic body.
- Strokes penetrating the ball, pink target walls/interior, or static teal obstacles are rejected whole (never auto-clipped), consume zero Active or Attempt ink, and trigger visual + optional haptic feedback, while intentional surface contact with teal platforms succeeds.
- Ball entering the pink target cup triggers completion only after ~400 ms of continuous dwell inside the internal sensor, with no duplicate completion events.
- Out-of-bounds detection triggers automatic level failure, while a stationary/stuck ball never auto-fails (showing only a gentle restart suggestion after ~8 seconds of inactivity).
- **Undo** removes only the most recent player drawing (decreasing Active ink without refunding Attempt ink, resetting the ball, or pausing physics) and updates collision state safely.
- **Restart** performs a full reset of the ball, physics world, Active ink, Attempt ink, and all drawings.
- Star scoring uses **Attempt ink** (plus stroke count), still allows level completion past the recommended ink budget (minimum 1 star), and preserves the highest star rating.
- Pause stops physics and blocks drawing.
- Level completion saves progress via `@react-native-async-storage/async-storage`.

## UI Testing

- All buttons work.
- Screens open correctly via `expo-router`.
- Navigation is consistent (including Android hardware back handling).
- Modals display properly.
- Fredoka (display) and Nunito (body) typography render cleanly without clipping.
- No elements overlap across safe areas.

## Device & Build Testing (Expo Go vs. Development Builds)

- **Expo Go (SDK 58):** Suitable for early UI prototyping, `expo-router` navigation flows, runtime `useFonts` loading, and initial `@shopify/react-native-skia` / `matter-js` canvas verification inside the prebuilt SDK 58 sandbox (without custom native `app.json` binary settings).
- **Expo Development Builds (`expo-dev-client` + EAS Build):** Required once testing custom Android binary configuration (`com.drawdash.game`), build-time embedded fonts and `expo-splash-screen` artwork, adaptive icons, background/foreground lifecycle behavior, low-end Android 60 FPS profiling, and production AAB parity.
- **Target Matrix:** Test on physical Android devices across small/large displays, `16:9`–`20:9` aspect ratios, and lower-memory hardware.

## Performance Testing

- Frame-rate stability.
- Drawing responsiveness.
- Memory usage.
- Physics stability.
- Application startup time.
- Background and foreground transitions.

## Regression Testing

After every significant update, retest previously completed functionality.

---

# 30. DEVELOPMENT ROADMAP

## Phase 1 — Research and Planning

- Finalize the GDD.
- Finalize visual identity.
- Study reference gameplay.
- Design main screens.
- Define initial level layouts.

## Phase 2 — UI Prototype

- Create the project.
- Implement splash screen.
- Implement home screen.
- Implement level selection.
- Implement gameplay interface.
- Implement settings.

## Phase 3 — Core Physics Prototype

- Implement the ball.
- Implement gravity.
- Implement drawing.
- Implement physical shapes.
- Implement collisions.
- Test the physics engine.

## Phase 4 — Complete Gameplay

- Implement levels.
- Implement win detection.
- Implement failure detection.
- Implement restart.
- Implement undo.
- Implement pause.
- Implement progression.

## Phase 5 — Visual Polish

- Add animations.
- Add audio.
- Add haptics.
- Add success celebrations.
- Refine typography.
- Polish transitions.

## Phase 6 — Content Production

- Create 60 levels.
- Test level difficulty.
- Balance physics.
- Check solutions.
- Verify star thresholds.

## Phase 7 — Quality Assurance

- Test on Android.
- Fix crashes.
- Optimize performance.
- Test save functionality.
- Test different devices.
- Verify application behavior.

## Phase 8 — Google Play Release

- Configure application identity.
- Configure signing.
- Generate Android App Bundle.
- Prepare screenshots.
- Prepare feature graphic.
- Prepare store description.
- Complete required policy declarations.
- Test the release build.
- Submit through Google Play Console.

---

# 31. GOOGLE PLAY RELEASE REQUIREMENTS

The final release must satisfy the following configuration and store checklist:

- **Expo / React Native Baseline:** Expo SDK 58 stable, React Native 0.88 (New Architecture).
- **Application Name:** DrawDash.
- **Android Package Identifier:** `com.drawdash.game`.
- **Application & Adaptive Icons:** `1024×1024` adaptive icon (foreground + `#FFFFFF` background) and Play Store `512×512` icon.
- **Splash Screen:** `expo-splash-screen` artwork with `#FFFFFF` background.
- **Store Assets:** Feature graphic (`1024×500`), phone screenshots, short description, and full description.
- **Privacy & Child Safety:** Privacy policy URL, Data Safety declarations (no personal data collection, no ads/analytics SDKs in v1.0), appropriate content rating, and **Google Play Families Policy** compliance if children are included in the declared target audience.
- **Build Artifact:** Signed Android App Bundle (`.aab`) built with EAS Build targeting the current Google Play API level requirement at submission time.

---

# 32. DEFINITION OF DONE

DrawDash will be considered ready for its initial release when:

1. All core screens and gameplay overlays defined in Section 3 are functional via `expo-router`.
2. The splash screen and Fredoka/Nunito typography load cleanly without blank screens.
3. The live dynamic drawing and multi-stroke system works reliably on the `400 × 700` logical playfield without pausing physics, rejecting penetrating strokes without ink penalty.
4. Fixed-timestep physics simulation behaves consistently across Android devices and refresh rates.
5. The ball can reach and dwell inside the pink target cup/basket for 400 ms to complete levels.
6. Out-of-bounds failure detection works cleanly without auto-failing stationary balls (with optional ~8 s inactivity restart prompt), and win triggers never duplicate.
7. Undo (removing latest stroke and reducing Active ink without refunding Attempt ink or resetting the ball) and Restart (full reset) work correctly.
8. Attempt-ink star scoring and local `@react-native-async-storage/async-storage` progression are saved accurately.
9. All 60 levels are playable and tested (v1.0 without hints).
10. Audio (`expo-audio`), haptics (`expo-haptics`), and Skia/Reanimated animations work smoothly.
11. The application performs smoothly at 60 FPS on supported Android devices.
12. No critical crashes remain.
13. The Android Development Build and final release `.aab` (`com.drawdash.game`) pass testing.
14. Google Play submission, Privacy, and Families Policy compliance requirements are satisfied.

---

# 33. IMPORTANT DEVELOPMENT RULES

All development work must follow these rules:

1. Never sacrifice gameplay functionality for visual effects.
2. Keep the codebase modular and maintainable.
3. Do not introduce unnecessary gameplay mechanics.
4. Maintain the official DrawDash color palette.
5. Keep physics calculations predictable.
6. Test every new feature on a real device.
7. Do not remove working features while adding new ones.
8. Keep UI and game logic separate.
9. Do not generate random or untested level configurations.
10. Prioritize performance and user experience.

---

# 34. FINAL PROJECT VISION

DrawDash should become a polished, enjoyable and accessible physics puzzle game.

Its strength should come from one simple idea: players draw their own solutions and watch physics bring those solutions to life.

The game should feel friendly from the first launch, responsive during gameplay and rewarding after every completed level.

**DrawDash — Think. Draw. Solve.**

**Project Status:** Planning and Technical Specification  
**Documentation Version:** 1.0  
**Initial Release Scope:** 60 Levels  
**Primary Platform:** Android  
**Development Approach:** React Native + Expo  
**Source Code:** Not included in this document.
