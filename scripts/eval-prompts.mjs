import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function main() {
  const manifestPath = path.join(ROOT_DIR, "prompts", "manifest.json");
  assert(fs.existsSync(manifestPath), "Missing prompts/manifest.json");

  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
  assert(Array.isArray(manifest.artifacts) && manifest.artifacts.length > 0, "manifest.artifacts must be a non-empty array");

  const artifactKeys = new Set(manifest.artifacts.map((a) => `${a.id}@${a.version}`));

  for (const artifact of manifest.artifacts) {
    assert(artifact.id && artifact.version && artifact.owner, `Artifact missing id/version/owner: ${JSON.stringify(artifact)}`);
    assert(["approved", "deprecated"].includes(artifact.status), `Invalid status '${artifact.status}' for ${artifact.id}@${artifact.version}`);
    assert(artifact.modelConfig && typeof artifact.modelConfig.maxTokens === "number", `Missing modelConfig for ${artifact.id}@${artifact.version}`);

    const fullPath = path.join(ROOT_DIR, artifact.filePath);
    assert(fs.existsSync(fullPath), `Artifact file not found: ${artifact.filePath}`);

    if (artifact.rollbackTarget) {
      assert(
        artifactKeys.has(artifact.rollbackTarget),
        `Invalid rollbackTarget '${artifact.rollbackTarget}' for ${artifact.id}@${artifact.version}`
      );
    }

    const content = fs.readFileSync(fullPath, "utf-8");
    if (artifact.filePath.endsWith(".json")) {
      const parsed = JSON.parse(content);
      assert(parsed.id === artifact.id && parsed.version === artifact.version, `JSON artifact id/version mismatch in ${artifact.filePath}`);
      assert(Array.isArray(parsed.allowlistedTools) && parsed.allowlistedTools.length > 0, `Missing allowlistedTools in ${artifact.filePath}`);
      assert(typeof parsed.maxIterations === "number" && parsed.maxIterations > 0, `Missing maxIterations in ${artifact.filePath}`);
    } else {
      assert(content.includes(`id: ${artifact.id}`), `Markdown header missing id in ${artifact.filePath}`);
      assert(content.includes(`version: ${artifact.version}`), `Markdown header missing version in ${artifact.filePath}`);
    }
  }

  // Deterministic evaluation dataset checks
  const evalPath = path.join(ROOT_DIR, "prompts", "evals", "dataset-v1.json");
  assert(fs.existsSync(evalPath), "Missing prompts/evals/dataset-v1.json");
  const evalData = JSON.parse(fs.readFileSync(evalPath, "utf-8"));
  assert(Array.isArray(evalData.cases) && evalData.cases.length > 0, "Eval dataset cases cannot be empty");

  let passed = 0;
  for (const c of evalData.cases) {
    const activeArtifact = manifest.artifacts.find((a) => a.id === c.promptId && a.status === "approved");
    assert(activeArtifact, `No approved artifact found for promptId '${c.promptId}'`);

    for (const kw of c.expectedKeywords) {
      assert(
        c.simulatedResponse.toLowerCase().includes(kw.toLowerCase()),
        `Eval case '${c.id}' missing expected keyword '${kw}'`
      );
    }
    for (const forbidden of c.forbiddenPatterns) {
      assert(
        !c.simulatedResponse.toLowerCase().includes(forbidden.toLowerCase()),
        `Eval case '${c.id}' matched forbidden pattern '${forbidden}'`
      );
    }
    passed += 1;
  }

  console.log(
    JSON.stringify({
      status: "PASS",
      artifactsValidated: manifest.artifacts.length,
      evalCasesPassed: passed,
    })
  );
}

try {
  main();
} catch (err) {
  console.error("PROMPT_EVAL_FAILED:", err instanceof Error ? err.message : err);
  process.exit(1);
}
