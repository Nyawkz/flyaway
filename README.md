# FlyAway

An experimental browser-based digital Drosophila simulation.

## Features
- Procedural 3D fly anatomy rendered with Three.js.
- Autonomous synthetic LIF neural controller; the observer camera never controls the fly.
- Free camera, third-person and first-person observation modes.
- Virtual joystick for observer-camera movement and drag gestures for looking around.
- Neural activity, sensory telemetry and anatomy panels.
- Offline-capable PWA shell with numeric version checks and an update prompt.

## Run locally
Use Node.js 22 or newer:
```bash
npm ci
npm run check
npm start
```
Three.js is cached by the service worker during installation for offline use. The first install requires an internet connection.

## PWA updates
The current application version is stored in `version.json` and mirrored in `sw.js` / `src/main.js`. Increment all three version values for a release. When online, FlyAway compares the installed service-worker version with the server version and offers an update if the server is newer.

## Scientific status
The current controller is a synthetic 128-neuron LIF prototype. It is not the FlyWire connectome, and its motor outputs are not a biologically validated mapping to Drosophila muscles. Sensory encoding, connectome integration, motor-neuron mapping and calibrated biomechanics remain research milestones.

## GitHub Pages
The repository is published from GitHub Actions. Workflow: https://github.com/Nyawkz/flyaway/actions/workflows/pages.yml

Live site: https://nyawkz.github.io/flyaway/
