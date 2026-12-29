export default {game(api){api.pin({x:0,z:0,name:'mort'});api.on('tick',()=>{throw Error('tick cassé')})}}
