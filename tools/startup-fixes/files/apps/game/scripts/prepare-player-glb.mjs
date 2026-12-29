// Replaces the old one-line "prebuild" command.
// If the player model is already in the repo, nothing is downloaded and the build needs no network.
// If it is missing, it is generated once with ara3d (same command as before), then validated.
import { existsSync, mkdirSync, copyFileSync, readdirSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const target = "public/assets/characters/generated/player.glb";

function run(command, args) {
  const result = spawnSync(command, args, { stdio: "inherit", shell: process.platform === "win32" });
  if (result.status !== 0) {
    console.error(`Command failed: ${command} ${args.join(" ")}`);
    process.exit(result.status ?? 1);
  }
}

if (existsSync(target)) {
  console.log("player.glb is already in the repo. Skipping the character generator (no network needed).");
} else {
  console.log("player.glb is missing. Generating it once with ara3d. Commit the result so builds stop needing the network.");
  const outDir = join(tmpdir(), "akwantuo-player");
  rmSync(outDir, { recursive: true, force: true });
  run("npx", ["--yes", "ara3d@0.9.0", "export", "--params", "../../character-configs/player.json",
    "--formats", "glb", "--animations", "idle,walk,run", "--detail", "medium", "--out", outDir]);
  const generated = readdirSync(outDir).find((name) => name.toLowerCase().endsWith(".glb"));
  if (!generated) {
    console.error("ara3d finished but produced no .glb file.");
    process.exit(1);
  }
  mkdirSync("public/assets/characters/generated", { recursive: true });
  copyFileSync(join(outDir, generated), target);
}

run("node", ["scripts/validate-player-glb.mjs", target]);
