// The real race code and the real cars, taken from the page. The tests share this.
const {readFileSync}=require('node:fs')
const {join}=require('node:path')

const html=readFileSync(join(__dirname,'../index.html'),'utf8')
const physics=html.slice(html.indexOf('modules.race='),html.indexOf('modules.motor='))
const draw=html.slice(html.indexOf('function seat('),html.indexOf('function grid('))
// Build the real cars, so every hitbox is measured from the mesh on screen.
const garage=Function(`const modules={}
${html.slice(html.indexOf('modules.mesh='),html.indexOf('modules.race='))}
const cars=[${/const garage=\[(.*?)\]/.exec(html)[1].replace(/create(\w+)/g,(name,car)=>`modules.${car.toLowerCase()}.${name}`)}]
for(const car of cars){car.hitbox=modules.hitbox.measure(car);car.crown=modules.blade.crown(car)}
cars.sword=modules.blade.createSword()
return cars`)()
const named=name=>garage.findIndex(c=>c.name===name)
const game=Function('garage',
 'const modules={}\n'+physics+draw+'\nreturn {...modules.race,seat}')(garage)

module.exports={html,garage,named,game}
