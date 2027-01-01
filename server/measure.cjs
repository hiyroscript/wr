// Run with node server/measure.cjs after a car, an item or js/race/hitbox.js has changed. It takes
// three seconds to build all the cars and to measure them, which is too long for a server that
// starts when somebody knocks. So it gets the results from a file. The tests compare the two.
const {writeFileSync}=require('node:fs')
const {join}=require('node:path')
const {garage}=require('../tests/race.cjs')

const cars=garage.map(({name,ultimate,hitbox})=>({name,ultimate,hitbox}))
const solid=({name,hitbox})=>({name,hitbox}),{sign,cone,cart}=garage
const things={wagon:solid(garage.fleet.find(car=>car.name==='police wagon')),sign:solid(sign),signal:true,cone:solid(cone),cart:solid(cart)}
module.exports={cars,things}
if(require.main===module)writeFileSync(join(__dirname,'garage.mjs'),`// Made by server/measure.cjs. Do not edit.
export const cars=${JSON.stringify(cars)}
export const things=${JSON.stringify(things)}
`)
