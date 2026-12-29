// The simulation draws on Math.random. Tests replay the same draws every time,
// so that a failure always comes from the change under test.
import {beforeEach} from 'node:test'
import {generator} from '../src/plateau/city.js'
beforeEach(()=>{Math.random=generator(514)})
