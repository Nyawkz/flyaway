// Small, explicit LIF prototype. This is a synthetic network, not the FlyWire connectome.
export class LIFNetwork {
  constructor(size = 96) {
    this.size = size;
    this.v = new Float32Array(size);
    this.threshold = 1;
    this.rest = 0;
    this.reset = 0;
    this.tau = 18;
    this.refractory = new Uint8Array(size);
    this.spikes = new Uint8Array(size);
    this.rates = new Float32Array(size);
    this.weights = Array.from({length:size}, (_,i) => {
      const row = new Float32Array(size);
      for (let j=0;j<size;j++) {
        if (i !== j && ((i*17+j*31)%13)<3) row[j] = (((i*7+j*11)%100)/100-.42)*.34;
      }
      return row;
    });
    // Deliberate feed-forward pathways make this prototype responsive while
    // retaining explicit membrane integration and spike-based transmission.
    for (let i=42;i<78;i++) for (let j=0;j<42;j++) {
      if ((i*5+j*3)%7===0) this.weights[i][j] += .72;
    }
    for (let i=78;i<96;i++) for (let j=42;j<78;j++) {
      if ((i*11+j*7)%9===0) this.weights[i][j] += .88;
    }
    this.groups = {
      visual: [0,24], sensory: [24,42], interneurons: [42,78],
      motor: [78,96]
    };
    this.motor = {forward:0,turn:0,wing:0,leg:0};
    this.totalSpikes = 0;
    this.tick = 0;
  }
  step(input = {}) {
    const drive = new Float32Array(this.size);
    const visual = Math.max(0, Math.min(1, input.light ?? .25));
    const touch = Math.max(0, Math.min(1, input.touch ?? 0));
    const odor = Math.max(0, Math.min(1, input.odor ?? .1));
    const motion = Math.max(0, Math.min(1, input.motion ?? .2));
    for(let i=0;i<24;i++) drive[i] = visual * (i%3===0?1.8:.35) + motion*.5;
    for(let i=24;i<42;i++) drive[i] = touch*(i%2?2:1)+odor*.7;
    for(let i=42;i<78;i++) drive[i] = .08 + ((i*19+this.tick*7)%17)/100;
    for(let i=78;i<96;i++) drive[i] = .04;
    const next = new Uint8Array(this.size);
    for(let i=0;i<this.size;i++) {
      if(this.refractory[i]) { this.refractory[i]--; this.v[i]=this.reset; continue; }
      let syn = 0;
      for(let j=0;j<this.size;j++) if(this.spikes[j]) syn += this.weights[i][j];
      const noise = ((i*13+this.tick*29)%101)/101*.025;
      this.v[i] += (-(this.v[i]-this.rest) + drive[i] + syn + noise) / this.tau;
      if(this.v[i]>=this.threshold) { next[i]=1; this.v[i]=this.reset; this.refractory[i]=2; this.totalSpikes++; }
      this.rates[i] = this.rates[i]*.94 + next[i]*.06;
    }
    this.spikes = next;
    const avg = (a,b) => {let n=0;for(let i=a;i<b;i++)n+=this.rates[i];return n/(b-a);};
    this.motor.forward = avg(78,84);
    this.motor.turn = avg(84,90)-avg(90,96);
    this.motor.wing = avg(78,96);
    this.motor.leg = avg(78,90);
    this.tick++;
    return this.motor;
  }
  activeCount(){let n=0;for(const x of this.spikes)n+=x;return n;}
  snapshot(){return {spikes:this.totalSpikes,active:this.activeCount(),rates:Array.from(this.rates),motor:{...this.motor},tick:this.tick};}
}