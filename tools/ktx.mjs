import {encodeToKTX2} from 'ktx2-encoder';import sharp from 'sharp';
const imageDecoder=async buf=>{const {data,info}=await sharp(buf).ensureAlpha().raw().toBuffer({resolveWithObject:true});return {data:new Uint8Array(data),width:info.width,height:info.height}};
export async function toKtx(png,{srgb,normal,uastc}){
  const l=console.log;console.log=()=>{};
  try{return Buffer.from(await encodeToKTX2(png,{isUASTC:!!uastc,generateMipmap:true,isNormalMap:!!normal,isPerceptual:!!srgb,isSetKTX2SRGBTransferFunc:!!srgb,qualityLevel:normal?255:200,compressionLevel:2,needSupercompression:!!uastc,imageDecoder}))}finally{console.log=l}
}
