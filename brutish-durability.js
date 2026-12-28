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
});

console.log("Brutish Durability Automation loaded.");