import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../tailscale/run.sh", import.meta.url));

for (const port of ["41641", "0", ""]) {
  test(`startup assigns ${port || "an unset port"} to the daemon only`, () => {
    // Stop at the first daemon invocation, after the startup script has assembled both argument lists.
    const output = execFileSync("bash", ["-c", `
      bashio::config.true() { return 1; }
      bashio::config.has_value() { [[ "$1" == hostname || ( "$1" == port && -n "$TEST_PORT" ) ]]; }
      bashio::config() { if [[ "$1" == port ]]; then echo "$TEST_PORT"; else echo homeassistant; fi; }
      tailscaled() { printf '%s\\n' "$@" '---up---' "\${TAILSCALE_FLAGS[@]}"; exit 0; }
      source "$1"
    `, "startup-test", script], { encoding: "utf8", env: { ...process.env, TEST_PORT: port } });
    const [daemon, up] = output.trimEnd().split("\n---up---\n").map(args => args.split("\n"));
    const index = daemon.indexOf("--port");
    if (port) {
      assert.notEqual(index, -1);
      assert.equal(daemon[index + 1], port);
    } else {
      assert.equal(index, -1);
    }
    assert.ok(!up.includes("--port"));
  });
}
