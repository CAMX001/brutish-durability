Hooks.on("dnd5e.rollDeathSave", (rolls, details) => {
  const actor = details.subject;
  const roll = rolls[0];

  if (!actor || !roll) return;

  const hasFeature = actor.items.some(
    i => i.name === "Brutish Durability" && i.type === "feat"
  );

  if (!hasFeature || actor.system.attributes.hp.value !== 0) return;

  // Leave natural 20 recovery to Foundry.
  if (roll.total < 20 || roll.isCritical) return;

  // Modified total of 20+ restores 1 HP.
  details.updates["system.attributes.hp.value"] = 1;
  details.updates["system.attributes.death.success"] = 0;
  details.updates["system.attributes.death.failure"] = 0;
  details.outcome = "revive";
});

console.log("Brutish Durability Automation loaded.");
const BRUTISH_EFFECT_NAME = "Brutish Durability - Saving Throw Bonus";

const BRUTISH_EFFECT_CHANGES = [
  {
    key: "save",
    type: "dnd5e.bonus",
    value: "1d6",
    phase: "initial",
    conditions: JSON.stringify({
      k: "roll.ability",
      o: "in",
      v: ["str", "dex", "con", "int", "wis", "cha"]
    })
  },
  {
    key: "system.attributes.death.roll.bonus",
    type: "add",
    value: "1d6",
    phase: "initial",
    conditions: "{}"
  }
];

async function ensureBrutishSavingEffect(feature) {
  if (!feature) return;

  const changes = [...feature.effects]
    .filter(effect => !effect.disabled)
    .flatMap(effect => effect.toObject().system?.changes ?? []);

  const hasAbilityBonus = changes.some(c => {
  if (
    c.key !== "save" ||
    c.type !== "dnd5e.bonus" ||
    c.value !== "1d6"
  ) return false;

  try {
    const filter = typeof c.conditions === "string"
      ? JSON.parse(c.conditions)
      : c.conditions;

    return (
      filter?.k === "roll.ability" &&
      filter?.o === "in" &&
      Array.isArray(filter.v) &&
      ["str", "dex", "con", "int", "wis", "cha"]
        .every(ability => filter.v.includes(ability)) &&
      filter.v.length === 6
    );
  } catch {
    return false;
  }
});

  const hasDeathBonus = changes.some(c =>
    c.key === "system.attributes.death.roll.bonus" &&
    c.value === "1d6"
  );
  const hasConflictingSaveBonus = changes.some(c =>
  c.key === "save" &&
  c.type === "dnd5e.bonus" &&
  c.value === "1d6"
  );

  if (hasConflictingSaveBonus && !hasAbilityBonus) {
    console.warn(
      "Brutish Durability: Existing unfiltered or differently filtered saving throw bonus detected. Automatic effect creation skipped."
    );
    return;
  }

  const missingChanges = [];

  if (!hasAbilityBonus) {
    missingChanges.push(BRUTISH_EFFECT_CHANGES[0]);
  }

  if (!hasDeathBonus) {
    missingChanges.push(BRUTISH_EFFECT_CHANGES[1]);
  }

  if (!missingChanges.length) return;

  await feature.createEmbeddedDocuments("ActiveEffect", [
    {
      name: BRUTISH_EFFECT_NAME,
      img: "systems/dnd5e/icons/svg/items/feature.svg",
      type: "base",
      transfer: true,
      disabled: false,
      system: {
        changes: foundry.utils.deepClone(missingChanges)
      }
    }
  ]);

  console.log(
    `Brutish Durability: Added ${missingChanges.length} missing bonus change(s).`
  );
}

Hooks.on("createItem", async (item) => {
  if (
    item.name !== "Brutish Durability" ||
    item.type !== "feat" ||
    !item.parent ||
    item.parent.documentName !== "Actor"
  ) return;

  if (!game.user.isGM) return;

  await ensureBrutishSavingEffect(item);
});

Hooks.once("ready", async () => {
  if (!game.user.isGM) return;

  for (const actor of game.actors) {
    const features = actor.items.filter(
      item =>
        item.name === "Brutish Durability" &&
        item.type === "feat"
    );

    for (const feature of features) {
      await ensureBrutishSavingEffect(feature);
    }
  }

  console.log(
    "Brutish Durability: Existing character features checked."
  );
});
