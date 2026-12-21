// Synthetic spiking controller for an autonomous fly.
// This is an explicitly-labelled LIF prototype, not a FlyWire connectome.
export class LIFNetwork {
  constructor() {
    this.size = 128;
    this.v = new Float32Array(this.size);
    this.refractory = new Uint8Array(this.size);
    this.spikes = new Uint8Array(this.size);
    this.rates = new Float32Array(this.size);
    this.totalSpikes = 0;
    this.tick = 0;
    this.tau = 9;
    this.threshold = 0.30;
    this.weights = Array.from({length:this.size},(_,i)=>{
      const row=new Float32Array(this.size);
      for(let j=0;j<this.size;j++){
        if(i!==j && ((i*37+j*19)%23)<3) row[j]=(((i*13+j*7)%17)/17-.28)*.24;
      }
      return row;
    });
    // Sensory -> association -> motor pathways.
    for(let i=56;i<104;i++) for(let j=0;j<56;j++)
      if((i*5+j*3)%11===0) this.weights[i][j]+=.52;
    for(let i=104;i<128;i++) for(let j=56;j<104;j++)
      if((i*7+j*11)%13===0) this.weights[i][j]+=.62;
    // Recurrent local circuitry.
    for(let i=56;i<104;i++) for(let j=56;j<104;j++)
      if(i!==j && (i*3+j*5)%29===0) this.weights[i][j]+=.12;
    this.groups={visual:[0,32],sensory:[32,56],interneurons:[56,104],motor:[104,128]};
    this.motor={forward:0,turn:0,climb:0,wing:0,leg:0};
    this._phase=0;
  }
  step(input={},dt=1/120){
    this._phase+=dt;
    const clamp=v=>Math.max(0,Math.min(1,Number(v)||0));
    const left=clamp(input.left),right=clamp(input.right);
    const looming=clamp(input.looming),odor=clamp(input.odor);
    const ground=clamp(input.ground),ceiling=clamp(input.ceiling);
    const drive=new Float32Array(this.size);
    for(let i=0;i<16;i++) drive[i]=.05+left*(i%4===0?2.4:.35);
    for(let i=16;i<32;i++) drive[i]=.05+right*(i%4===0?2.4:.35);
    for(let i=32;i<40;i++) drive[i]=looming*1.7;
    for(let i=40;i<48;i++) drive[i]=odor*(i%2?1.2:.5);
    for(let i=48;i<56;i++) drive[i]=(i%2?ground:ceiling)*1.5;
    for(let i=56;i<104;i++){
      const phase=this._phase* (2.1+(i%7)*.13)+(i%9)*.71;
      drive[i]=.19+Math.max(0,Math.sin(phase))*.24;
    }
    for(let i=104;i<128;i++) drive[i]=.025;
    const next=new Uint8Array(this.size);
    for(let i=0;i<this.size;i++){
      if(this.refractory[i]){this.refractory[i]--;this.v[i]=0;continue;}
      let syn=0;
      for(let j=0;j<this.size;j++) if(this.spikes[j]) syn+=this.weights[i][j];
      const noise=((i*17+this.tick*31)%97)/97*.018;
      this.v[i]+=(-(this.v[i]) + drive[i] + syn + noise)*(dt*1000/this.tau);
      if(this.v[i]>=this.threshold){next[i]=1;this.v[i]=0;this.refractory[i]=2;this.totalSpikes++;}
      this.rates[i]=this.rates[i]*.91+next[i]*.09;
    }
    this.spikes=next;
    const avg=(a,b)=>{let n=0;for(let i=a;i<b;i++)n+=this.rates[i];return n/(b-a);};
    const leftVision=avg(0,16),rightVision=avg(16,32);
    const cpg=avg(72,88);
    const avoid=avg(56,64);
    const turnSignal=(rightVision-leftVision)*2.8;
    this.motor.forward=Math.max(0,Math.min(1,.22+cpg*5.2-looming*.42));
    this.motor.turn=Math.max(-1,Math.min(1,turnSignal+Math.sin(this._phase*.43)*.10));
    this.motor.climb=Math.max(-1,Math.min(1,(ceiling-ground)*.9+Math.sin(this._phase*.7)*.12));
    this.motor.wing=Math.max(.15,Math.min(1,.32+cpg*4.5));
    this.motor.leg=Math.max(0,Math.min(1,.12+avoid*2));
    this.tick++;
    return this.motor;
  }
  activeCount(){let n=0;for(const x of this.spikes)n+=x;return n;}
  snapshot(){return {spikes:this.totalSpikes,active:this.activeCount(),rates:Array.from(this.rates),motor:{...this.motor},tick:this.tick};}
}