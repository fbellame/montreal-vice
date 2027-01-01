// The files of art/ read from disk, for tests. The browser uses art-bundle.js.
import {readFileSync} from 'node:fs'
export const bytes=async name=>readFileSync(new URL('art/'+name+'.bin',import.meta.url))
export const picture=async()=>null
