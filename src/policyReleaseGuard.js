// Production build id is injected by Vite. Node unit tests and dev bypass the network check.
export const APP_BUILD_ID = typeof __MISO_BUILD_ID__ === 'string' ? __MISO_BUILD_ID__ : 'local-dev';
export const RELEASE_UPDATED = 'POLICY_RELEASE_UPDATED';
export const RELEASE_UNAVAILABLE = 'POLICY_RELEASE_UNAVAILABLE';

export function releaseGuardMessage(error){
  if(error?.code===RELEASE_UPDATED)return '새 정책이 배포되어 현재 화면에서는 저장하지 않았어요. 입력 내용을 확인한 뒤 앱을 새로고침하고 다시 등록해주세요. 신규 작성은 같은 탭의 임시보관에서 이어할 수 있어요. 기존 판매 수정 내용은 새로고침 전에 별도로 확인해주세요.';
  if(error?.code===RELEASE_UNAVAILABLE)return '최신 정책 버전을 확인하지 못했어요. 입력 내용은 유지됩니다. 연결 상태를 확인한 뒤 다시 저장해주세요.';
  return null;
}

function releaseError(code){
  return Object.assign(new Error(code),{code});
}

// Fetch a fresh, same-origin deployment manifest immediately before writing.
// No customer/employee/sale data is sent to this endpoint.
export async function assertCurrentRelease({buildId=APP_BUILD_ID,fetcher=globalThis.fetch,timeoutMs=5000}={}){
  if(buildId==='local-dev')return;
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
    const response=await fetcher('/policy-release.json?fresh='+Date.now(),{
      cache:'no-store',credentials:'same-origin',signal:controller.signal,
      headers:{Accept:'application/json'}
    });
    if(!response.ok)throw releaseError(RELEASE_UNAVAILABLE);
    const manifest=await response.json();
    if(typeof manifest?.buildId!=='string'||!manifest.buildId)throw releaseError(RELEASE_UNAVAILABLE);
    if(manifest.buildId!==buildId)throw releaseError(RELEASE_UPDATED);
  }catch(error){
    if(error?.code===RELEASE_UPDATED)throw error;
    throw releaseError(RELEASE_UNAVAILABLE);
  }finally{clearTimeout(timer);}
}
