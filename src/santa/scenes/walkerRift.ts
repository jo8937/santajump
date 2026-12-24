/** A compact, dark spatial ripple, drawn behind the original sprite. */
export function paintWalkerRift(g:Phaser.GameObjects.Graphics,x:number,y:number,p:number,frame:number,still:boolean){
  const t=still?0:frame*.045;
  const strength=.35+.65*Math.max(0,Math.min(1,p));
  const radius=12+16*strength;
  // Near-black distortion with a cold rim; keep the exact fall column readable.
  for(let ring=3;ring>=0;ring--){
    const r=radius+ring*4;
    g.fillStyle(ring===0?0x05030d:0x10091e,(ring===0?.89:.13)*strength);
    g.fillEllipse(x+Math.sin(t+ring)*ring*1.5,y+Math.cos(t+ring)*ring,r*2,r*1.22);
  }
  for(let ring=0;ring<3;ring++){
    const r=radius+ring*5;
    g.lineStyle(ring===0?1.6:1,ring===0?0x9771bc:0x4d326f,strength*(ring===0?.83:.37));
    let previous:{x:number;y:number}|undefined;
    for(let j=0;j<=24;j++){
      const a=j*Math.PI/12;
      const w=1+.10*Math.sin(a*3+t+ring)+.055*Math.cos(a*5-t*1.3);
      const next={x:x+Math.cos(a)*r*w,y:y+Math.sin(a)*r*.61*w};
      if(previous)g.lineBetween(previous.x,previous.y,next.x,next.y);
      previous=next;
    }
  }
  // Dark wisps are limited to six short curves. No allocation or particle pool.
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3+t*.65;
    const sx=x+Math.cos(a)*radius*.68,sy=y+Math.sin(a)*radius*.44;
    const ex=x+Math.cos(a+.22)*radius*1.42,ey=y+Math.sin(a+.22)*radius*.81;
    g.lineStyle(2,0x1d1031,.65*strength).lineBetween(sx,sy,ex,ey);
  }
}


/** The only visual representation of an intangible, entering walker.
 * Keep the monster sprite completely absent; glowing eyes identify the
 * dark vapor without suggesting an active contact hitbox. */
export function paintWalkerCloud(g:Phaser.GameObjects.Graphics,x:number,y:number,frame:number,still:boolean){
  const t=still?0:frame*.065;
  // Several offset smoky lobes create a compact organic cloud, visible
  // against black space without a bright solid silhouette or tentacles.
  for(let i=0;i<7;i++){
    const a=i*Math.PI*2/7;
    const drift=1.8*Math.sin(t+a*2.3);
    const px=x+Math.cos(a)*(18+drift);
    const py=y+Math.sin(a)*(13+drift*.65);
    const w=31+3*Math.sin(t*.8+i*1.7);
    const h=24+3*Math.cos(t*.9+i*1.9);
    g.fillStyle(0x302140,.28).fillEllipse(px,py,w+8,h+8);
    g.fillStyle(0x170e26,.73).fillEllipse(px,py,w,h);
    g.fillStyle(0x080611,.91).fillEllipse(px,py,w-5,h-5);
  }
  g.fillStyle(0x05040c,.98).fillEllipse(x,y,42,33);
  // Eye glow breathes locally rather than flashing the whole screen.
  const gleam=still?.86:.64+.36*Math.pow(Math.max(0,Math.sin(t*.95)),5);
  for(const side of [-1,1]){
    const ex=x+side*7,ey=y-3;
    g.fillStyle(0x5bd9e8,.14*gleam).fillEllipse(ex,ey,17,14);
    g.fillStyle(0x5adbd8,.30*gleam).fillEllipse(ex,ey,10,8);
    g.fillStyle(0x8afff3,.96*gleam).fillEllipse(ex,ey,6,3.6);
    g.fillStyle(0xedffff,.90*gleam).fillEllipse(ex,ey,2.4,1.8);
  }
}
