import assert from 'node:assert/strict';

import { resolveCityStateChange } from './cityStateLogic.js';

/**
 * Keeps the test focused on the location-master rule:
 * city drives state, and stale state must be cleared or replaced.
 */
const createLookup = (cityToState) => (city) => cityToState[city] ?? '';

const runCase = (name, assertion) => {
  try {
    assertion();
    console.log(`PASS ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}`);
    throw error;
  }
};

runCase('replaces a stale state when the city changes to a recognised city', () => {
  const result = resolveCityStateChange('Mumbai', createLookup({
    MUMBAI: 'MAHARASHTRA',
  }));

  assert.deepEqual(result, {
    city: 'MUMBAI',
    state: 'MAHARASHTRA',
    autoFilled: true,
  });
});

runCase('clears the state when the city is blank', () => {
  const result = resolveCityStateChange('   ', createLookup({
    MUMBAI: 'MAHARASHTRA',
  }));

  assert.deepEqual(result, {
    city: '',
    state: '',
    autoFilled: false,
  });
});

runCase('clears the state when the city is not recognised', () => {
  const result = resolveCityStateChange('Atlantis', createLookup({
    MUMBAI: 'MAHARASHTRA',
  }));

  assert.deepEqual(result, {
    city: 'ATLANTIS',
    state: '',
    autoFilled: false,
  });
});
