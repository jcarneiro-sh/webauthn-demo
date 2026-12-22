/** Prints one step of a ceremony in the terminal, with its details below. */
export function log(title: string, details: Record<string, unknown> = {}) {
  console.log(`\n${title}`);
  for (const [name, value] of Object.entries(details)) {
    console.log(`   ${name.padEnd(16)} ${value}`);
  }
}
