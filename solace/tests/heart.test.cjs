const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const read = file => fs.readFileSync(require("node:path").join(__dirname, "..", file), "utf8");
const tick = () => new Promise(resolve => setImmediate(resolve));
function setup() {
  const create = vm.runInNewContext(read("heart.js")+"\ncreateHeartVoice", {
    setTimeout: (fn,ms) => setTimeout(fn,ms).unref(), clearTimeout
  });
  const messages=[], sources=[], worker={postMessage:m=>messages.push(m),terminate(){}};
  const context = {
    state:"running", createBuffer:()=>({copyToChannel(){},duration:1}),
    createBufferSource(){
      const source={connect(){},start(){sources.push(this)}, stop(){this.stopped=true},disconnect(){}};
      return source;
    }
  };
  const reply = (id, extra={})=>worker.onmessage({data:{id,audio:new Float32Array(10),sampling_rate:24000,...extra}});
  return {voice:create(()=>context,()=>worker),sources,messages,reply,context};
}
test("preview generates audio once and reuses the sample on the next tap", async()=>{
  const {voice,sources,messages,reply}=setup();
  const first=voice.preview();await tick();reply(1);
  sources[0].onended();assert.equal(await first,true);
  const next=voice.preview();await tick();sources[1].onended();
  assert.equal(await next,true);assert.equal(messages.length,1);
});
test("stop during generation and Next during playback ignore stale results", async()=>{
  const {voice,sources,messages,reply}=setup();
  const first=voice.say("Greeting",()=>{},"Weather");await tick();
  assert.equal(messages[0].ahead,"Weather");
  voice.stop();assert.equal(await first,false);
  const second=voice.say("Calendar");await tick();
  reply(1);assert.equal(sources.length,0);
  reply(2);voice.stop();assert.equal(await second,false);
  assert.equal(sources[0].stopped,true);
  assert.equal(sources[0].onended,null);
});
test("blocked audio and model failure leave a retry path without device speech",async()=>{
  const {voice,context,messages,reply,sources}=setup();
  context.state="suspended";context.resume=()=>Promise.reject(new Error());
  assert.equal(await voice.say("Briefing"),false);
  assert.equal(messages.length,0);
  context.state="running";
  const failed=voice.say("Try");await tick();reply(2,{error:true});
  assert.equal(await failed,false);assert.equal(sources.length,0);
  const retry=voice.say("Try");await tick();reply(3);
  sources[0].onended();assert.equal(await retry,true);
});
test("worker reuses only the next sentence and drops prepared audio when closed", async()=>{
  const generated=[], replies=[];
  const self={postMessage:m=>replies.push(m.id)};
  const ctx=vm.createContext({self, fake:{generate:async text=>{
    generated.push(text);return {audio:new Float32Array(1),sampling_rate:24000};
  }}});
  vm.runInContext(read("heart-worker.js")+"\nmodel=fake;",ctx);
  await self.onmessage({data:{id:1,text:"Greeting",ahead:"Weather"}});
  await self.onmessage({data:{id:2,text:"Weather",ahead:"Agenda"}});
  assert.deepEqual(generated,["Greeting","Weather","Agenda"]);
  await self.onmessage({data:{cancel:true}});
  await self.onmessage({data:{id:3,text:"Agenda"}});
  assert.equal(generated.length,4);assert.deepEqual(replies,[1,2,3]);
});
