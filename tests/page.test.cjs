// Run with node --test. The page is spread over many files: it has to load all of them.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readdirSync,readFileSync}=require('node:fs')
const {join}=require('node:path')
const {root,page,styles,scripts}=require('./page.cjs')

const files=folder=>readdirSync(join(root,folder),{withFileTypes:true}).flatMap(f=>f.isDirectory()?files(folder+'/'+f.name):[folder+'/'+f.name])

test('the page loads every style and every script exactly once',()=>{
 assert.deepEqual([...styles].sort(),files('css').sort())
 assert.deepEqual([...scripts].sort(),files('js').sort())
 // Nothing else, in particular no ES modules: they do not run from a folder.
 assert.equal(page.match(/<script/g).length,scripts.length)
})

test('each script is strict and only uses parts from the ones above it',()=>{
 const there=new Set()
 for(const file of scripts){
  const code=readFileSync(join(root,file),'utf8'),adds=/^modules\.(\w+)=/m.exec(code)?.[1]
  assert.ok(code.startsWith("'use strict'\n"),file)
  if(adds)there.add(adds)
  if(file==='js/modules.js')there.add('samples')
  for(const [,part] of code.matchAll(/\bmodules\.(\w+)/g))assert.ok(there.has(part),`${file} uses ${part}`)
 }
})

test('the game is called World Racers',()=>{
 assert.match(page,/<title>World Racers<\/title>/);assert.match(page,/<main id="game" class="home" aria-label="World Racers\. /)
})
