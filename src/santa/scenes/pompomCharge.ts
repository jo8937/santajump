const W=80,H=97,FRAMES=9;
export const POMPOM_TEXTURE='santa-pompom-charge';

/** Runtime overlay of just the white fabric inside each original hat pompom.
 * Keep all original pixels and outlines untouched; the face/brim are outside
 * these little boxes. Frame 4 is the front-facing hurt pose, with no pompom. */
export function pompomPixels(source:Uint8ClampedArray){
  const width=W*FRAMES,out=new Uint8ClampedArray(source.length);
  for(let frame=0;frame<FRAMES;frame++){
    if(frame===4)continue;
    const left=frame*W+(frame<4?61:0),right=frame*W+(frame<4?79:18);
    const seed=22*width+frame*W+(frame<4?70:9);
    const stack=[seed],visited=new Set<number>();
    while(stack.length){
      const pixel=stack.pop()!,x=pixel%width,y=Math.floor(pixel/width);
      if(x<left||x>right||y<12||y>32||visited.has(pixel))continue;
      visited.add(pixel);
      const i=pixel*4,r=source[i],g=source[i+1],b=source[i+2],a=source[i+3];
      if(!a||Math.min(r,g,b)<90||Math.max(r,g,b)-Math.min(r,g,b)>20)continue;
      const light=(r+g+b)/3;
      out[i]=Math.round(light*.77);out[i+1]=Math.round(light*.45);out[i+2]=light;out[i+3]=a;
      stack.push(pixel-1,pixel+1,pixel-width,pixel+width);
    }
  }
  return out;
}

export function createPompomTexture(scene:Phaser.Scene){
  if(scene.textures.exists(POMPOM_TEXTURE))return;
  const width=W*FRAMES,texture=scene.textures.createCanvas(POMPOM_TEXTURE,width,H)!;
  const ctx=texture.context;
  ctx.drawImage(scene.textures.get('santa').getSourceImage() as HTMLImageElement,0,0);
  const pixels=ctx.getImageData(0,0,width,H);
  pixels.data.set(pompomPixels(pixels.data));
  ctx.putImageData(pixels,0,0);
  for(let frame=0;frame<FRAMES;frame++)texture.add(frame,0,frame*W,0,W,H);
  texture.refresh();
}
