const [, , commandName = "command", phase = "a future phase"] = process.argv;

console.error(
  `[NOT IMPLEMENTED] "${commandName}" is reserved for ${phase} and is intentionally not faked in PHASE-00.`,
);
console.error("See IMPLEMENTATION.md for the phase schedule.");
process.exit(2);
