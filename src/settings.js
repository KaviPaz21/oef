// Player settings, graphics presets and key bindings. Stored in this browser only.
export const PRESETS={
  low:   {scale:.7, shadow:1024,cascades:2,shadowFar:90, grass:.35,plants:.6,lod:.6, ao:false,bloom:true, aa:'fxaa',grain:false,groundHi:0,rays:false,aniso:2},
  medium:{dof:14,scale:.85,shadow:1536,cascades:3,shadowFar:130,grass:.65,plants:.85,lod:.85,ao:true,aoHalf:true,bloom:true,aa:'smaa',grain:true,groundHi:1,rays:false,aniso:4},
  high:  {dof:22,scale:1,  shadow:2048,cascades:3,shadowFar:170,grass:1,  plants:1,  lod:1.1,ao:true,aoHalf:true,bloom:true,aa:'smaa',grain:true,groundHi:1,rays:true,aniso:8},
  ultra: {dof:36,scale:1.25,shadow:3072,cascades:4,shadowFar:240,grass:1.5,plants:1.15,lod:1.6,ao:true,aoHalf:false,bloom:true,aa:'smaa',grain:true,groundHi:1,rays:true,aniso:16},
};
export const ACTIONS={forward:'Move forward',back:'Move back',left:'Move left',right:'Move right',sprint:'Sprint',slow:'Walk quietly',crouch:'Crouch',prone:'Lie down',jump:'Jump, vault',leanL:'Lean left',leanR:'Lean right',reload:'Reload',melee:'Close strike',interact:'Interact',throw:'Throw stone',binoc:'Binoculars',nv:'Night vision',thermal:'Thermal camera',map:'Map',tasks:'Objectives',w1:'Primary weapon',w2:'Sidearm',light:'Fire mode',help:'Show all keys'};
export const DEFAULT_KEYS={forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',sprint:'ShiftLeft',slow:'AltLeft',crouch:'KeyC',prone:'KeyZ',jump:'Space',leanL:'KeyQ',leanR:'KeyE',reload:'KeyR',melee:'KeyV',interact:'KeyF',throw:'KeyG',binoc:'KeyB',nv:'KeyN',thermal:'KeyT',map:'KeyM',tasks:'Tab',w1:'Digit1',w2:'Digit2',light:'KeyX',help:'KeyH'};
const DEF={preset:null,difficulty:'regular',sens:1,adsSens:.75,invert:false,fov:72,volume:.8,subtitles:true,toggleAim:false,toggleCrouch:true,bob:1,dynamic:true,showFps:false,dof:true,guide:true,keys:{...DEFAULT_KEYS}};
const K='sandglass.settings';
let saved={};try{saved=JSON.parse(localStorage.getItem(K)||'{}')}catch{}
export const settings={...DEF,...saved,keys:{...DEFAULT_KEYS,...(saved.keys||{})}};
export const firstRun=!PRESETS[settings.preset];if(firstRun)settings.preset='high';
export const saveSettings=()=>{try{localStorage.setItem(K,JSON.stringify(settings))}catch{}};
export const DIFFICULTY={
  recruit:{name:'Recruit',detect:.65,hurt:.42,aim:.5,react:1.6},
  regular:{name:'Regular',detect:1,hurt:1,aim:1,react:1},
  veteran:{name:'Veteran',detect:1.3,hurt:1.5,aim:1.35,react:.75},
};
export const diff=()=>DIFFICULTY[settings.difficulty]||DIFFICULTY.regular;
