import * as T from './vendor/three.js';
import {phoneScreen} from './screen.js';

// Broad softboxes appear in the aluminum, glass and individual lens coatings as the device turns.
function studio(renderer) {
  const sheet = document.createElement('canvas');
  sheet.width = 1024;
  sheet.height = 512;
  const ctx = sheet.getContext('2d');
  ctx.fillStyle = '#35383e';
  ctx.fillRect(0,0,1024,512);
  for (const [x,y,w,h,color] of [[45,54,145,360,'#ffffff'],[570,80,180,280,'#edf2fa'],[790,190,44,220,'#b2bdd3'],[250,0,350,82,'#e0e2e5']]) {
    ctx.fillStyle = color;
    ctx.fillRect(x,y,w,h);
  }
  const map = new T.CanvasTexture(sheet);
  map.mapping = T.EquirectangularReflectionMapping;
  map.colorSpace = T.SRGBColorSpace;
  const baker = new T.PMREMGenerator(renderer);
  const env = baker.fromEquirectangular(map);
  baker.dispose();
  map.dispose();
  return env.texture;
}

export async function createPhone(canvas, poster, flightPoster) {
  const {scene:asset} = await new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder)
    .loadAsync(new URL('iphone-18-pro.glb',import.meta.url).href);
  const renderer = new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  scene.environment = studio(renderer);
  const camera = new T.PerspectiveCamera(19,1,.1,10);
  camera.position.z = 3.21;
  const pivot = new T.Group();
  const box = new T.Box3().setFromObject(asset);
  asset.position.sub(box.getCenter(new T.Vector3()));
  pivot.scale.setScalar(1/box.getSize(new T.Vector3()).y);
  pivot.rotation.order='ZXY';
  pivot.add(asset);
  scene.add(pivot);
  // The USD AR glass translates to black transmission in glTF. A thin cover lets
  // the original lens barrels and diaphragm geometry remain visible beneath it.
  asset.traverse(mesh => {
    const m=mesh.material;
    if (!m) return;
    if (['OpticalCover','OpticalElement','FrontCover'].includes(m.name)) {
      m.transmission=0;
      m.transparent=true;
      m.opacity=m.name==='OpticalElement'?.44:.13;
      m.depthWrite=false;
      m.color.setHex(0x374457);
      m.roughness=.13;
      m.clearcoat=1;
    }
    if (m.name==='RearGlass') {
      m.transmission=0;
      m.transparent=true;
      m.opacity=.40;
      m.depthWrite=false;
    }
    // The remaining transmissive parts are tiny side and camera inserts. Blend
    // their existing materials with the hardware behind them in the main pass.
    if (m.transmission > 0) {
      m.opacity = 1 - m.transmission;
      m.transparent = true;
      m.depthWrite = false;
      m.transmission = 0;
    }
    if(m.name==='Unibody') m.envMapIntensity=1.7;
  });
  const screen = phoneScreen(poster, flightPoster);
  const texture = new T.CanvasTexture(screen.surface);
  texture.colorSpace = T.SRGBColorSpace;
  texture.flipY = false;
  texture.anisotropy = Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const display = asset.getObjectByName('TrivioDisplay');
  display.material = new T.MeshBasicMaterial({map:texture,toneMapped:false});
  const light = new T.DirectionalLight(0xffffff,1.4);
  light.position.set(-2,3,4);
  scene.add(light,new T.HemisphereLight(0xffffff,0x888992,.65));
  let resolution=0, renderedYaw, renderedTime, renderedFlights;
  // Project the silhouette once at its resting angle. The layout uses these
  // fractions of the canvas to crop the hardware rather than the square canvas.
  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  const point=new T.Vector3();
  const crop={left:1,right:0,top:1,bottom:0};
  asset.traverse(mesh=>{
    if(!mesh.isMesh) return;
    const positions=mesh.geometry.attributes.position;
    for(let i=0;i<positions.count;i++) {
      point.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld).project(camera);
      const x=(point.x+1)/2,y=(1-point.y)/2;
      crop.left=Math.min(crop.left,x); crop.right=Math.max(crop.right,x);
      crop.top=Math.min(crop.top,y); crop.bottom=Math.max(crop.bottom,y);
    }
  });
  function render(yaw,pixels,time,flights=false) {
    const updateScreen = time !== undefined && (time !== renderedTime || flights !== renderedFlights);
    if (yaw === renderedYaw && resolution === pixels && !updateScreen) return;
    if (resolution!==pixels) {
      resolution=pixels;
      renderer.setSize(pixels,pixels,false);
    }
    if (updateScreen) {
      renderedTime=time;
      renderedFlights=flights;
      screen.draw(time,flights);
      texture.needsUpdate=true;
    }
    const rad=Math.PI/180;
    renderedYaw=yaw;
    pivot.rotation.y=yaw*rad;
    renderer.render(scene,camera);
  }
  return {render,crop};
}
