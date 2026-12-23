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
