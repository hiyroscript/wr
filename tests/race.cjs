// The real race code and the real cars, taken from the page. The tests share this.
const {readFileSync}=require('node:fs')
const {join}=require('node:path')

const html=readFileSync(join(__dirname,'../index.html'),'utf8')
const physics=html.slice(html.indexOf('modules.race='),html.indexOf('modules.motor='))
const draw=html.slice(html.indexOf('function seat('),html.indexOf('function grid('))
const list=name=>RegExp(`const ${name}=\\[(.*?)\\]`).exec(html)[1].replace(/create(\w+)/g,(create,car)=>`modules.${car.toLowerCase()}.${create}`)
// Build the real cars, so every hitbox is measured from the mesh on screen.
// FLEET holds the cars that no racer gets.
const garage=Function(`const modules={}
${html.slice(html.indexOf('modules.mesh='),html.indexOf('modules.race='))}
const [cars,fleet]=[[${list('garage')}],[${list('fleet')}]]
for(const car of [...cars,...fleet]){car.hitbox=modules.hitbox.measure(car);car.crown=modules.blade.crown(car)}
cars.sword=modules.blade.createSword();cars.fleet=fleet;cars.sign=modules.stopsign.createStopSign();cars.sign.hitbox=modules.hitbox.measure(cars.sign);cars.signal=modules.signal.createSignal();cars.cone=modules.cone.createCone();cars.cone.hitbox=modules.hitbox.enclose(cars.cone.outline);cars.cart=fleet.find(car=>car.name==='shopping cart')
return cars`)()
const named=name=>garage.findIndex(c=>c.name===name)
const game=Function('garage',
 'const modules={}\n'+physics+draw+'\nreturn {...modules.race,seat}')(garage)

// A seed that gives ITEM to the first N racers who take a bubble and could get either.
function drawing(item,n=1){
 for(let seed=1;;seed++)if(Array.from({length:n},(_,i)=>game.luck(seed,'bubble:'+i)<.5?'sign':'chaser').every(k=>k===item))return seed
}

module.exports={html,garage,fleet:garage.fleet,signal:garage.signal,named,game,drawing}
