// n8ao also ships a pass for the pmndrs "postprocessing" library and imports its base class at load.
// This project uses three's own EffectComposer, so the build aliases "postprocessing" to this stub.
export class Pass { constructor() { this.enabled = true; this.needsSwap = true; } setSize() {} dispose() {} }
