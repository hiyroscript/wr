// The real race code and the real cars, taken from the page. The tests share this.
const {readFileSync}=require('node:fs')
const {join}=require('node:path')

const html=readFileSync(join(__dirname,'../index.html'),'utf8')
const physics=html.slice(html.indexOf('modules.race='),html.indexOf('modules.motor='))
const draw=html.slice(html.indexOf('function seat('),html.indexOf('function grid('))
const list=name=>RegExp(`const ${name}=\\[(.*?)\\]`).exec(html)[1].replace(/create(\w+)/g,(create,car)=>`modules.${car.toLowerCase()}.${create}`)
// Build the real cars, so every hitbox is measured from the mesh on screen.
// FLEET holds the cars that no racer gets, and PROPS the things that no race has in it.
const garage=Function(`const modules={}
${html.slice(html.indexOf('modules.mesh='),html.indexOf('modules.race='))}
const [cars,fleet]=[[${list('garage')}],[${list('fleet')}]]
for(const car of [...cars,...fleet]){car.hitbox=modules.hitbox.measure(car);car.crown=modules.blade.crown(car)}
cars.sword=modules.blade.createSword();cars.fleet=fleet;cars.props=[${list('props')}]
return cars`)()
const named=name=>garage.findIndex(c=>c.name===name)
const game=Function('garage',
 'const modules={}\n'+physics+draw+'\nreturn {...modules.race,seat}')(garage)

module.exports={html,garage,fleet:garage.fleet,props:garage.props,named,game}
