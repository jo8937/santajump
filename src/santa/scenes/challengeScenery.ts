import {CHALLENGE_SCENERY,challengeSceneryBlend} from '../endless/challengeSky';
type Stage = typeof CHALLENGE_SCENERY[number];
const W=280,H=476;
const CELLS = {
  pulsar:['77,191,250','186,233,255'],
  magnetar:['172,83,206','255,164,215'],
  'black-hole':['179,68,43','255,181,102'],
  'white-hole':['98,144,255','214,239,255'],
};

function makeBackdrop(scene:Phaser.Scene,stage:Stage){
  const key='challenge-sky-v1-'+stage.id;
  if(scene.textures.exists(key))return key;
  const texture=scene.textures.createCanvas(key,W,H),ctx=texture.context;
  const [outer,inner]=CELLS[stage.id];
  const black=stage.id==='black-hole',white=stage.id==='white-hole';
  const x=stage.id==='magnetar'?95:174,y=174;
  const radial=(radius:number,stops:readonly (readonly [number,string])[])=>{
    const g=ctx.createRadialGradient(x,y,0,x,y,radius);
    stops.forEach(([at,color])=>g.addColorStop(at,color));
    ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  };
  ctx.fillStyle='#080b1e';ctx.fillRect(0,0,W,H);
  radial(250,[[0,`rgba(${outer},.30)`],[.48,`rgba(${outer},.10)`],[1,'transparent']]);
  let seed=19;
  const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<138;i++){
    const sx=rng()*W,sy=rng()*H,r=rng();
    ctx.fillStyle=`rgba(${i%5===0?inner:'204,218,249'},${.18+r*.49})`;
    const dot=r>.94?1.45:.57;
    ctx.fillRect(sx,sy,dot,dot);
  }
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(black?-.23:stage.id==='pulsar'?-.44:.25);
  if(black||white){
    // Stacked tapered arcs give the accretion disk an illuminated near side.
    for(let ring=0;ring<21;ring++){
      ctx.strokeStyle=`rgba(${ring%4===0?inner:outer},${.035+(20-ring)*.008})`;
      ctx.lineWidth=ring%4===0?2:.75;
      ctx.beginPath();ctx.ellipse(0,0,41+ring*2.45,11+ring*.88,0,0,Math.PI*2);ctx.stroke();
    }
  }else if(stage.id==='pulsar'){
    const beam=ctx.createLinearGradient(0,-170,0,170);
    [0,.18,.5,.82,1].forEach((p,i)=>beam.addColorStop(p,`rgba(${inner},${[0,.12,.58,.12,0][i]})`));
    ctx.fillStyle=beam;ctx.beginPath();
    ctx.moveTo(-23,-157);ctx.lineTo(1,-13);ctx.lineTo(23,157);ctx.lineTo(-1,13);ctx.closePath();ctx.fill();
  }else{
    for(let f=0;f<12;f++){
      ctx.strokeStyle=`rgba(${f%2?inner:outer},${.18-f*.009})`;
      ctx.lineWidth=1.4;ctx.beginPath();
      ctx.moveTo(0,-24);
      ctx.bezierCurveTo(60+f*6,-110+f*7,88+f*5,76-f*3,0,24);
      ctx.bezierCurveTo(-69-f*4,70-f*4,-70-f*4,-93+f*7,0,-24);
      ctx.stroke();
    }
  }
  ctx.restore();
  if(black){
    radial(47,[[.55,'#03030d'],[.62,'#0b0613'],[.71,`rgba(${inner},.88)`],[.79,`rgba(${outer},.36)`],[1,'transparent']]);
  }else{
    radial(white?77:46,[[0,'#f8fcff'],[.14,'#f8fcff'],[.22,`rgba(${inner},.69)`],[.47,`rgba(${outer},.23)`],[1,'transparent']]);
  }
  texture.refresh();
  return key;
}

export class ChallengeScenery {
  private layers:Phaser.GameObjects.Image[]=[];
  constructor(private scene:Phaser.Scene,private width:number,private height:number,private still:boolean){}
  paint(enabled:boolean,meters:number,time:number,practiceAt?:number){
    const active=enabled?challengeSceneryBlend(meters,practiceAt):undefined;
    if(!active){this.layers.forEach(layer=>layer.setVisible(false));return;}
    for(let i=0;i<2;i++) {
      const stage=i?active.stage:active.previous;
      const alpha=i?active.mix:1;
      if(!stage||alpha<=0||(!i&&active.mix>=1)){this.layers[i]?.setVisible(false);continue;}
      const key=makeBackdrop(this.scene,stage);
      const layer=this.layers[i]??(this.layers[i]=this.scene.add.image(0,0,key).setOrigin(.5).setDepth(-12+i*.1));
      const rhythm=stage.id==='pulsar'?1800:stage.id==='magnetar'?3100:6400;
      // No opacity flashes: the distant field takes one shallow, continuous breath.
      const pulse=this.still?0:.5-.5*Math.cos(time/rhythm*Math.PI*2);
      const offset=this.still?0:Math.sin(time*.00056+stage.at*.0004)*4+(i?-(1-active.mix)*15:active.mix*10);
      layer.setTexture(key).setDisplaySize(this.width*(1.05+.011*pulse),this.height*(1.12+.011*pulse))
        .setAlpha(alpha).setVisible(true).setPosition(this.width/2,this.height/2+offset);
    }
  }
}
