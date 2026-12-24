import { test } from 'node:test';
import { flyEveryKitWith } from './pilot.ts';

test('every kit with canvas wings can fly 6 km through any weather', () => flyEveryKitWith('canvas'));
