export const ANDROMEDA_LAUNCH_MS=2700;
const SKY_TRAVEL=17000;
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const smooth=(t:number)=>t*t*(3-2*t);
const TAU=Math.PI*2;
type Point={x:number;y:number};

export function andromedaLaunchFrame(elapsed:number,width:number,height:number,start:Point){
  const t=clamp(elapsed/ANDROMEDA_LAUNCH_MS);
  const lift=1-(1-clamp(t/.72))**2;
  const dive=smooth(clamp((t-.53)/.47));
  const portal={x:width*.63,y:height*.31};
  const rising={x:start.x+(width*.44-start.x)*lift,y:start.y+(height*.35-start.y)*lift};
  return {
    t,dive,portal,x:rising.x+(portal.x-rising.x)*dive,y:rising.y+(portal.y-rising.y)*dive,
    rotation:1260*(t*.34+t*t*.66),
    scale:(1-.11*lift)*(1-.97*dive),alpha:1-smooth(clamp((dive-.80)/.20)),
    travel:SKY_TRAVEL*t*t, speed:Math.sin(Math.PI*t**.7),
  };
}

export class AndromedaLaunch {
  private readonly fx:Phaser.GameObjects.Graphics;
  private width:number;
  private height:number;
  private startAt:Point={x:0,y:0};
  constructor(scene:Phaser.Scene,width:number,height:number){
    this.fx=scene.add.graphics().setDepth(4).setName('andromeda-star-tunnel');
    this.width=width;this.height=height;
  }
  start(x:number,y:number){this.startAt={x,y};}

  frame(elapsed:number){
    const f=andromedaLaunchFrame(elapsed,this.width,this.height,this.startAt),g=this.fx.clear(),w=this.width,h=this.height;
    const {x:cx,y:cy}=f.portal;
    // Vertical star streaks travel down as the camera shoots up.
    for(let i=0;i<48;i++){
      const x=(i*79.31+19)%w, depth=.30+(i%7)*.12;
      const y=((i*59.73+f.travel*depth*.43)%(h+70))-35;
      const a=Math.min(.66,(.20+f.speed*.40)*depth)*(1-f.dive*.78);
      const tail=5+f.speed*(18+i%5*11)*depth;
      g.lineStyle(i%8===0?2:1,i%3===0?0xc7c5ff:0xe6f4ff,a).lineBetween(x,y,x,y+tail);
    }
    const open=smooth(clamp((f.t-.22)/.53));
    if(open>0){
      const r=(10+68*open)*(1-.35*f.dive);
      for(let band=0;band<4;band++){
        const radius=r*(.43+band*.32),a=open*(.92-.15*band);
        g.lineStyle(3+(3-band),[0xffebbb,0xbdd7ff,0xb080fa,0x7457bd][band],a*.38);
        g.beginPath();
        for(let k=0;k<=32;k++){
          const q=k/32*TAU+f.t*(4+band)+(band*.94);
          const lean=-.42,rx=Math.cos(q)*radius,ry=Math.sin(q)*radius*.46;
          const x=cx+rx*Math.cos(lean)-ry*Math.sin(lean),y=cy+rx*Math.sin(lean)+ry*Math.cos(lean);
          if(k===0)g.moveTo(x,y);else g.lineTo(x,y);
        }
        g.strokePath();
      }
      for(let i=0;i<23;i++){
        const q=i*2.39996+f.t*(7+i%4),r0=r*(.40+(i%9)*.15)*(1-.42*f.dive);
        const x=cx+Math.cos(q)*r0,y=cy+Math.sin(q)*r0*.53;
        g.fillStyle(i%3===0?0xffe7a7:0xcbbdfa,open*.73).fillCircle(x,y,1+i%3*.45);
      }
      g.fillStyle(0x202850,open*.92).fillCircle(cx,cy,r*.31);
      g.fillStyle(0xdff8ff,open).fillCircle(cx,cy,2.5+3*f.dive);
      // Passage turns the familiar inward spiral into an outward ejection.
      const out=smooth(clamp((f.dive-.66)/.34));
      if(out>0)for(let i=0;i<24;i++){
        const q=i*TAU/24+f.t*.25;
        const radial=14+out*(77+i%5*24),tail=8+out*22;
        const co=Math.cos(q),si=Math.sin(q);
        g.lineStyle(i%4===0?2:1,i%3===0?0xffefcf:0xc3f2ff,(1-out*.78)*.68);
        g.lineBetween(cx+co*radial,cy+si*radial,cx+co*(radial+tail),cy+si*(radial+tail));
      }
    }
    // A restrained blue dissolve avoids a full-screen white flash.
    if(f.dive>.80)g.fillStyle(0x131d3c,.86*smooth(clamp((f.dive-.80)/.20))).fillRect(0,0,w,h);
    return f;
  }
  clear(){this.fx.clear();}
}
