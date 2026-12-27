import { test } from 'node:test';
import { throughEveryWorld } from './doors.ts';

test('every kit gets through every world unhurt, in every stage (2 of 2)', () => throughEveryWorld(1));
