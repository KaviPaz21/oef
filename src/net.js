// Downloads that survive a busy host: a dropped connection or a 429/5xx answer is tried again, with a growing pause.
const real=window.fetch.bind(window),wait=ms=>new Promise(r=>setTimeout(r,ms));
export const PAUSES=[400,1200,3000,6000];
window.fetch=async(...a)=>{
  for(let i=0;;i++){
    const last=i>=PAUSES.length;
    try{const r=await real(...a);if(last||(r.status!==429&&r.status<500))return r}
    catch(e){if(last||e?.name==='AbortError')throw e}
    await wait(PAUSES[i]*(.8+Math.random()*.4));
  }
};
