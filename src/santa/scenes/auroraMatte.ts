import {clamp01} from '../endless/skyBands.ts';

const RIBBON=.70;
const MAX_HOLE=36;

// Patch only small, closed gaps inside the bright ribbon. An open channel
// between curtains is part of the lighting design, not a defect.
export function buildAuroraMatte(pixels:Uint8ClampedArray,width:number,height:number){
  const count=width*height,tone=new Float32Array(count);
  for(let i=0;i<count;i++){
    const k=i*4,r=pixels[k],g=pixels[k+1],b=pixels[k+2];
    const green=clamp01((g-Math.max(r+7,b-15))/91);
    const violet=clamp01((b-g-28)/78)*clamp01((r-25)/58);
    tone[i]=Math.max(green,violet*.65);
  }
  const seen=new Uint8Array(count),queue=new Int32Array(count),patches:{i:number;r:number;g:number;b:number;a:number}[]=[];
  for(let i=0;i<count;i++){
    if(seen[i]||tone[i]>=RIBBON)continue;
    queue[0]=i;seen[i]=1;
    let size=1,open=false,min=1;
    for(let k=0;k<size;k++){
      const at=queue[k],x=at%width,y=Math.floor(at/width);
      min=Math.min(min,tone[at]);
      if(x===0||y===0||x===width-1||y===height-1)open=true;
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        if((dx===0&&dy===0)||x+dx<0||x+dx>=width||y+dy<0||y+dy>=height)continue;
        const n=at+dy*width+dx;
        if(!seen[n]&&tone[n]<RIBBON){seen[n]=1;queue[size++]=n;}
      }
    }
    if(open||size>MAX_HOLE||min>.62)continue;
    for(let k=0;k<size;k++){
      const at=queue[k],x=at%width,y=Math.floor(at/width);
      let red=0,green=0,blue=0,alpha=0,total=0;
      for(let dy=-5;dy<=5;dy++)for(let dx=-5;dx<=5;dx++){
        if(x+dx<0||x+dx>=width||y+dy<0||y+dy>=height)continue;
        const n=at+dy*width+dx,d=dx*dx+dy*dy;
        if(tone[n]<RIBBON||d>25)continue;
        const weight=1/d,s=n*4;
        red+=pixels[s]*weight;green+=pixels[s+1]*weight;blue+=pixels[s+2]*weight;
        alpha+=tone[n]*weight;total+=weight;
      }
      if(!total)continue;
      const amount=.32+.68*clamp01((RIBBON-tone[at])/.2),s=at*4;
      const blend=(base:number,target:number)=>base+(target/total-base)*amount;
      patches.push({i:at,r:blend(pixels[s],red),g:blend(pixels[s+1],green),b:blend(pixels[s+2],blue),
        a:blend(tone[at],alpha)});
    }
  }
  for(const p of patches){
    const k=p.i*4;
    pixels[k]=p.r;pixels[k+1]=p.g;pixels[k+2]=p.b;tone[p.i]=p.a;
  }
  for(let i=0;i<count;i++){
    const y=Math.floor(i/width)/height;
    pixels[i*4+3]=255*tone[i]*clamp01((.69-y)/.27);
  }
}
