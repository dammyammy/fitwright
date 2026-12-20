import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CATALOGUE } from '../src/geometry.js';
import { CATALOG_SPECS } from '../src/plan-core.js';
import { FIT_TYPE_ROWS, FIT_GROUPS } from '../public/planner/bridge.js';
import { TOOL_DEFINITIONS } from '../src/tools.js';

test('catalogue, bridge and tool counts stay fixed', () => {
  assert.equal(Object.keys(CATALOGUE).length, 51);
  assert.equal(Object.keys(CATALOG_SPECS).length, 48);
  assert.equal(FIT_TYPE_ROWS.length, 51);
  assert.equal(FIT_GROUPS.length, 9);
  assert.equal(TOOL_DEFINITIONS.length, 15);
});

test('every catalogue type maps to a planner spec and one group', () => {
  const fitTypes = FIT_TYPE_ROWS.map(([fitType]) => fitType);
  assert.equal(new Set(fitTypes).size, 51);
  for (const fitType of fitTypes) assert.ok(fitType in CATALOGUE, fitType);
  for (const fitType of Object.keys(CATALOGUE)) assert.ok(fitTypes.includes(fitType), fitType);
  for (const [, plannerType] of FIT_TYPE_ROWS) assert.ok(plannerType in CATALOG_SPECS, plannerType);
  for (const plannerType of Object.keys(CATALOG_SPECS))
    assert.ok(
      FIT_TYPE_ROWS.some(([, mapped]) => mapped === plannerType),
      plannerType,
    );
  const grouped = FIT_GROUPS.flatMap(([, types]) => types);
  assert.equal(grouped.length, 51);
  assert.equal(new Set(grouped).size, 51);
  for (const fitType of Object.keys(CATALOGUE)) assert.ok(grouped.includes(fitType), fitType);
});
