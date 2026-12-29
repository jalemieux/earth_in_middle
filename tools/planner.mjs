import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const model = fileURLToPath(new URL('../.cache/models/Qwen3-1.7B-Q4_K_M.gguf',import.meta.url))
const binary = process.env.PATH.split(':').map(d=>join(d,'llama-completion')).find(p=>existsSync(p))
export const plannerReady = () => Boolean(binary && existsSync(model))
let busy = false
const schema = {
  type:'object', additionalProperties:false,
  properties:{
    theme:{type:'string',enum:['garden','market','craft','stone','woodland','coast','light','water']},
    feature:{type:'string',enum:['grove','garden','waterfall','citadel','hall','camp','none']},
    layout:{type:'string',enum:['lanes','terraces','rings']},
    trees:{type:'string',enum:['none','sparse','normal','dense','wild']},
    buildings:{type:'string',enum:['none','sparse','normal','dense','wild']},
    relief:{type:'string',enum:['none','sparse','normal','dense','wild']}
  }, required:['theme','feature','layout','trees','buildings','relief']
}
export async function plan({description,context}) {
  if (busy || !plannerReady() || typeof description!=='string'||typeof context!=='string') throw Error('Planner unavailable')
  busy = true
  try {
    const clean = s=>s.replace(/[<>|]/g,' ').slice(0,1350)
    const prompt = '<|im_start|>system\nYou design regional details for a fictional geographic model. Match the request and existing culture. Return only a JSON object. Choose one available local theme from garden, market, craft, stone, woodland, coast, light or water. Respect the available choices in the request. Set feature to grove, garden, waterfall, citadel, hall, camp or none. Set layout to lanes, terraces or rings. For trees, buildings and relief select none, sparse, normal, dense or wild (maximum). Do not add a settlement to a natural place unless requested.\n<|im_end|>\n<|im_start|>user\nLocation and environment: '+clean(context)+'\nRequest: '+clean(description)+' /no_think<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n'
    const stdout=await new Promise((ok,fail)=>{
      const p=spawn(binary,['-m',model,'--no-conversation','--no-display-prompt','--no-warmup','--temp','0','-n','140','-c','3072','-t','5','--json-schema',JSON.stringify(schema),'-p',prompt],{stdio:['ignore','pipe','pipe'],timeout:45000})
      let output='',log=''
      p.stdout.on('data',b=>{ output+=b })
      p.stderr.on('data',b=>{ log=(log+b).slice(-600) })
      p.on('error',fail)
      p.on('close',code=>code===0?ok(output):fail(Error(log)))
    })
    const data=JSON.parse(stdout.slice(stdout.indexOf('{'), stdout.lastIndexOf('}')+1))
    for (const [k,v] of Object.entries(schema.properties)) if(!v.enum.includes(data[k])) throw Error('Invalid plan')
    const amount = {none:0,sparse:.35,normal:1,dense:1.55,wild:2}
    return {theme:data.theme,feature:data.feature, layout:data.layout, trees:amount[data.trees], buildings:amount[data.buildings],relief:amount[data.relief]}
  } finally { busy=false }
}
