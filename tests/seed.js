// The simulation draws on Math.random. Tests replay the same draws every time,
// so that a failure always comes from the change under test.
import {beforeEach} from 'node:test'
import {generator,loadAll} from '../src/jeu/city.js'
beforeEach(()=>{Math.random=generator(514)})
// Tests see the whole city; in the game, districts come and go.
loadAll()
