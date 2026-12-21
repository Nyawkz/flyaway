# FlyAway

FlyAway is an experimental browser-based digital Drosophila project.

## Current implementation
- Three.js procedural 3D fly anatomy and a simple test environment.
- Side, third-person and first-person camera modes.
- Touch/mouse virtual joystick and orbit camera controls.
- A runnable leaky integrate-and-fire (LIF) network prototype.
- Live neural activity and telemetry panels.
- Static deployment architecture for GitHub Pages.

## Run
Open the repository through GitHub Pages, or serve this directory with any static HTTP server. Three.js is loaded as an ES module from jsDelivr, so an internet connection is required for the initial library load.

## Scientific status
The current LIF network is a small synthetic test network. It is **not** the FlyWire connectome and its motor outputs are not yet a biologically validated mapping to Drosophila muscles. FlyWire data integration, sensory encoding, motor-neuron mapping and calibrated biomechanics are subsequent research milestones.

## GitHub Pages
Repository Settings → Pages → Deploy from a branch → `main` → `/ (root)`.
