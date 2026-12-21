import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { randomUUID } from 'node:crypto';

export default defineConfig(({command})=>{
  const buildId=command==='build'?(process.env.VERCEL_GIT_COMMIT_SHA||process.env.GITHUB_SHA||randomUUID()):'local-dev';
  return {
    define:{__MISO_BUILD_ID__:JSON.stringify(buildId)},
    plugins:[react(),{
      name:'miso-policy-release',
      apply:'build',
      generateBundle(){
        this.emitFile({type:'asset',fileName:'policy-release.json',source:JSON.stringify({buildId})});
      }
    }]
  };
});
