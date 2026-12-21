import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const mat = (color, roughness=.55, metalness=.05, extra={}) => new THREE.MeshStandardMaterial({color,roughness,metalness,...extra});
const dark = mat('#201b1a',.42), amber = mat('#9c5830',.38), abdomenMat = mat('#493026',.48), stripe = mat('#d18a3d',.5), eyeMat = mat('#8d1c24',.24,.12), wingMat = new THREE.MeshPhysicalMaterial({color:'#b8d7d1',roughness:.2,metalness:.12,transparent:true,opacity:.43,side:THREE.DoubleSide,depthWrite:false});
function ellipsoid(parent, name, scale, position, material) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1,24,16),material);
  mesh.name=name; mesh.scale.set(...scale); mesh.position.set(...position); mesh.castShadow=true; mesh.receiveShadow=true; parent.add(mesh); return mesh;
}
function rod(parent,a,b,radius,material) {
  const d=new THREE.Vector3().subVectors(b,a), mesh=new THREE.Mesh(new THREE.CylinderGeometry(radius*.72,radius,d.length(),8),material);
  mesh.position.copy(a).add(b).multiplyScalar(.5); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()); mesh.castShadow=true; parent.add(mesh); return mesh;
}
export function createFly(scene) {
  const root=new THREE.Group(); root.name='Drosophila'; scene.add(root);
  const body=new THREE.Group(); root.add(body);
  ellipsoid(body,'thorax',[.34,.3,.43],[0,0,0],amber);
  ellipsoid(body,'scutellum',[.25,.12,.19],[0,-.17,-.28],dark);
  ellipsoid(body,'head',[.29,.29,.28],[0,.02,.57],amber);
  ellipsoid(body,'left compound eye',[.145,.2,.17],[-.225,.07,.63],eyeMat);
  ellipsoid(body,'right compound eye',[.145,.2,.17],[.225,.07,.63],eyeMat);
  // Fine eye facets
  for(let side of [-1,1]) for(let y=0;y<5;y++) for(let x=0;x<4;x++){
    const px=side*(.14+x*.025), py=-.04+y*.055;
    const dot=ellipsoid(body,'ommatidium',[.009,.009,.009],[px,py,.76-Math.abs(x-1.5)*.012],mat('#d65b54',.35));
  }
  // Segmented abdomen
  for(let i=0;i<6;i++){
    const z=-.34-i*.16, radius=.27-i*.025;
    ellipsoid(body,'abdomen segment '+(i+1),[radius,radius*.78,.15],[0,-.015,z],i%2?abdomenMat:stripe);
  }
  // Halteres
  for(const s of [-1,1]){
    rod(body,new THREE.Vector3(s*.23,.02,-.35),new THREE.Vector3(s*.42,.16,-.48),.025,dark);
    ellipsoid(body,'haltere knob',[.055,.035,.065],[s*.43,.16,-.49],amber);
    // antennae
    rod(body,new THREE.Vector3(s*.1,.23,.7),new THREE.Vector3(s*.16,.42,.86),.012,dark);
    ellipsoid(body,'arista',[.018,.018,.018],[s*.16,.42,.86],dark);
  }
  // Six articulated legs, each with animated coxa/femur/tibia/tarsus segments.
  const legs=[];
  for(let side of [-1,1]) for(let i=0;i<3;i++){
    const hip=new THREE.Group(); hip.position.set(side*.25,-.16,.19-i*.24); body.add(hip);
    const femur=rod(hip,new THREE.Vector3(0,0,0),new THREE.Vector3(side*.22,-.12,.03),.045,amber);
    const knee=new THREE.Group(); knee.position.set(side*.22,-.12,.03); hip.add(knee);
    rod(knee,new THREE.Vector3(0,0,0),new THREE.Vector3(side*.18,-.28,(i-1)*.06),.022,dark);
    rod(knee,new THREE.Vector3(side*.18,-.28,(i-1)*.06),new THREE.Vector3(side*.22,-.36,(i-1)*.08),.012,amber);
    legs.push({hip,knee,side,index:i});
  }
  // Two translucent wings with simple vein geometry, mounted on separate pivots.
  const wings=[];
  for(const side of [-1,1]){
    const pivot=new THREE.Group(); pivot.position.set(side*.13,.2,-.04); body.add(pivot);
    const shape=new THREE.Shape(); shape.moveTo(0,0); shape.quadraticCurveTo(side*.18,.28,side*.73,.57); shape.quadraticCurveTo(side*.82,.62,side*.77,.48); shape.quadraticCurveTo(side*.55,.08,side*.08,-.06); shape.closePath();
    const mesh=new THREE.Mesh(new THREE.ShapeGeometry(shape,24),wingMat); mesh.rotation.x=-.12; pivot.add(mesh);
    const veinMat=new THREE.LineBasicMaterial({color:'#789f9b',transparent:true,opacity:.5});
    const lines=[
      [[0,0],[side*.72,.52]],[[side*.08,0],[side*.57,.32]],[[side*.25,.18],[side*.76,.49]],[[side*.45,.31],[side*.78,.55]]
    ];
    for(const pts of lines){const g=new THREE.BufferGeometry().setFromPoints(pts.map(p=>new THREE.Vector3(p[0],p[1],.004)));pivot.add(new THREE.Line(g,veinMat));}
    wings.push(pivot);
  }
  // Ground-contact visual reference and soft body light
  const glow=new THREE.PointLight('#8adcca',.5,3); glow.position.set(0,.8,0); root.add(glow);
  return {root,body,legs,wings,update(motor,t){
    const drive=Math.min(1,Math.max(0,motor.forward*7));
    const turn=Math.max(-1,Math.min(1,motor.turn*8));
    body.rotation.y=turn*.18;
    body.position.y=Math.sin(t*5)*.018+drive*.025;
    legs.forEach(({hip,knee,side,index})=>{
      const phase=t*9+(index%2)*Math.PI+(side<0?Math.PI:0);
      hip.rotation.x=Math.sin(phase)*(.12+drive*.22);
      hip.rotation.z=side*(.12+Math.sin(phase)*.08);
      knee.rotation.x=.22+Math.max(0,Math.sin(phase))* .42;
    });
    const flap=(.16+motor.wing*3.5);
    wings.forEach((w,i)=>{w.rotation.x=Math.sin(t*70+i*Math.PI)*flap;w.rotation.z=(i===0?-1:1)*(.18+Math.sin(t*70+i*Math.PI)*.08);});
    root.position.y += 0;
  }};
}