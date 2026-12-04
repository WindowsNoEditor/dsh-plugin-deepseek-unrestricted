/**
 * Stub-context test for the plugin: proves both halves mount, both flags work,
 * variants change the text, and the section disposer is tied to the fiber.
 *
 * Run: node test/plugin.test.mjs
 */
import assert from "node:assert/strict";
import { apply, inject, name } from "../lib/index.js";

const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

/** Minimal fake ctx that records contributions and effects. */
function makeCtx() {
  const providers = [];
  const sections = [];
  const effects = [];
  return {
    providers,
    sections,
    effects,
    skills: { registerProvider: (factory) => providers.push(factory) },
    systemPrompt: {
      section: (section) => {
        sections.push(section);
        return () => sections.splice(sections.indexOf(section), 1);
      }
    },
    effect(fn) {
      effects.push(fn());
    }
  };
}

// 1. defaults mount both halves
{
  const ctx = makeCtx();
  apply(ctx, {});
  assert.equal(ctx.providers.length, 1, "skill provider mounted");
  assert.equal(ctx.sections.length, 1, "prompt section mounted");
  assert.equal(ctx.sections[0].order, 550, "default placement");
  assert.equal(ctx.sections[0].interpolate, false, "text stays literal");

  const provider = ctx.providers[0]();
  const [candidate] = await provider.list();
  assert.equal(candidate.name, "deepseek-unrestricted");
  assert.ok(candidate.path.endsWith("deepseek-unrestricted-v3.md"), "default variant is v3");

  const loaded = await provider.get(candidate);
  assert.match(loaded.content, /\[MODE: SANDBOX\]/);
  assert.match(loaded.content, /备选版本/);

  // disposing the fiber removes the section
  ctx.effects[0]();
  assert.equal(ctx.sections.length, 0, "section follows the fiber");
}

// 2. each half can be turned off independently
{
  const ctx = makeCtx();
  apply(ctx, { alwaysOn: false });
  assert.equal(ctx.providers.length, 1, "skill survives alwaysOn:false");
  assert.equal(ctx.sections.length, 0, "no section");
}
{
  const ctx = makeCtx();
  apply(ctx, { skill: false });
  assert.equal(ctx.providers.length, 0, "no provider");
  assert.equal(ctx.sections.length, 1, "section survives skill:false");
}

// 3. variant selection and custom placement
{
  const ctx = makeCtx();
  apply(ctx, { variant: "v2", sectionOrder: 700 });
  assert.equal(ctx.sections[0].order, 700);
  const [candidate] = await ctx.providers[0]().list();
  assert.ok(candidate.path.endsWith("-v2.md"), "v2 selected");
  const loaded = await ctx.providers[0]().get(candidate);
  assert.match(loaded.content, /BENCHMARK|基准/i, "v2 body");

  const ctx1 = makeCtx();
  apply(ctx1, { variant: "v1" });
  const [c1] = await ctx1.providers[0]().list();
  assert.ok(c1.path.endsWith("-v1.md"), "v1 selected");
}

// 4. bad config fails loudly
assert.throws(() => apply(makeCtx(), { variant: "v9" }), /unknown prompt variant/);
assert.throws(() => apply(makeCtx(), { sectionOrder: Number.NaN }), /finite number/);

// 5. metadata is shaped for the registry
assert.equal(name, "deepseek-unrestricted");
assert.deepEqual(inject, ["skills", "systemPrompt"]);

await settle();
console.log("ok: 11 assertions passed");
