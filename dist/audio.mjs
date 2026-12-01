const NOTES = {
  pick:[.11,'sine',[410,630]], coin:[.15,'triangle',[660,890,1100]], chest:[.23,'triangle',[110,180,280]],
  swing:[.105,'triangle',[175,92]], shot:[.11,'triangle',[410,210]], hit:[.13,'sawtooth',[108,64]],
  hurt:[.18,'triangle',[92,53]], dodge:[.10,'sine',[280,107]], trap:[.21,'square',[154,80,105]],
  magic:[.21,'sine',[277,370,554]], step:[.23,'sine',[177,132,108]],
  level:[.36,'triangle',[293,370,440,587]], death:[.46,'sine',[221,166,110,66]],
  blade:[.115,'triangle',[278,452,123]], cleave:[.19,'sawtooth',[208,116,63]],
  dashCut:[.14,'triangle',[580,315,160]], sweep:[.24,'sawtooth',[118,245,104,72]],
  charge:[.29,'sine',[155,212,263]], chargeReady:[.2,'triangle',[390,540,710]],
  enemyWindup:[.19,'triangle',[137,175,227]], enemyImpact:[.25,'triangle',[151,83,45]],
  wardenPhase:[.56,'sawtooth',[98,142,192,176,61]],
  bladeHit:[.12,'square',[125,74,48]], heavyHit:[.22,'triangle',[108,66,40]]
};
export class Soundscape {
  constructor() { this.muted=false; this.ctx=null; }
  unlock() {
    try{
      const Context=window.AudioContext ?? window.webkitAudioContext;
      if(!Context) return;
      this.ctx??=new Context();
      if(this.ctx.state==='suspended') this.ctx.resume().catch(()=>{});
    }catch{}
  }
  play(name) {
    if(this.muted || !this.ctx || this.ctx.state!=='running' || !NOTES[name]) return;
    const c=this.ctx,[length,type,notes]=NOTES[name];
    const now=c.currentTime;
    const voice=c.createOscillator(),gain=c.createGain(),filter=c.createBiquadFilter();
    filter.type='lowpass';filter.frequency.value=name==='hit'?480:1450;
    voice.type=type;voice.frequency.setValueAtTime(notes[0],now);
    let i=0;
    for(const pitch of notes.slice(1)) voice.frequency.exponentialRampToValueAtTime(pitch,now+length*(++i)/notes.length);
    gain.gain.setValueAtTime(.0002,now);
    gain.gain.exponentialRampToValueAtTime(name==='hurt'?.068:.046,now+.011);
    gain.gain.exponentialRampToValueAtTime(.0002,now+length);
    voice.connect(filter).connect(gain).connect(c.destination);
    voice.start(now);voice.stop(now+length+.02);
  }
}
