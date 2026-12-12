import { spawn } from "node:child_process";
import { createMockApiServer, MOCK_ACCOUNTS, MOCK_PASSWORD } from "./mock-api.mjs";

const staff = process.argv.includes("--staff");
const demo = process.argv.includes("--demo");
// The recording stack runs both portals against one in-memory API so a take can
// cross from /rec to /staff with the same company, job and application state.
const modes = demo ? ["mock", "staff-mock"] : [staff ? "staff-mock" : "mock"];
const api = createMockApiServer({ demo });

const portFor = (mode) => {
  if (mode === "staff-mock") return process.env.STAFF_FRONTEND_PORT || (demo ? "5198" : "5138");
  return process.env.PUBLIC_FRONTEND_PORT || (demo ? "5199" : "5137");
};

const children = new Set();
let stopping = false;
let killTimer;

function stop(exitCode) {
  if (stopping) return;
  stopping = true;
  process.exitCode = exitCode;
  for (const child of children) child.kill("SIGTERM");
  // The mock API holds the event loop open; without closing it the detached
  // process outlives the recording.
  api.close();
  killTimer = setTimeout(() => {
    for (const child of children) child.kill("SIGKILL");
  }, 5000);
  killTimer.unref();
}

process.on("SIGINT", () => stop(130));
process.on("SIGTERM", () => stop(143));

api.on("error", (error) => {
  console.error("Không khởi động được API mock:", error.message);
  process.exitCode = 1;
});
api.listen(0, "127.0.0.1", () => {
  const apiPort = api.address().port;
  console.log("\nGuardianWork · API mock (dữ liệu lưu trong RAM, khởi động lại để đặt lại).");
  console.table(
    MOCK_ACCOUNTS.map(({ username, email, role }) => ({
      username,
      email,
      role,
      password: MOCK_PASSWORD,
    })),
  );
  if (demo) console.log("Chế độ demo: story reset có tại POST /api/mock/demo/reset.");
  const ports = [];
  for (const mode of modes) {
    const port = Number(portFor(mode));
    ports.push({ mode, port });
    const vite = spawn(
      process.execPath,
      [
        "node_modules/vite/bin/vite.js",
        "--host",
        "127.0.0.1",
        "--port",
        String(port),
        "--strictPort",
        "--mode",
        mode,
      ],
      {
        stdio: "inherit",
        env: {
          ...process.env,
          VITE_API_BASE_URL: "/api",
          API_PROXY_TARGET: `http://127.0.0.1:${apiPort}`,
        },
      },
    );
    children.add(vite);
    vite.on("error", (error) => {
      console.error(`Không khởi động được frontend ${mode}:`, error.message);
      stop(1);
    });
    vite.on("exit", (code, signal) => {
      children.delete(vite);
      if (!stopping) {
        console.error(
          `Frontend ${mode} đã dừng (${signal ?? code}); đang dừng cả API và các cổng còn lại.`,
        );
        stop(code || 1);
      }
      if (children.size === 0) clearTimeout(killTimer);
    });
  }
  for (const { mode, port } of ports) {
    const label = mode === "staff-mock" ? "Platform staff" : "Public";
    console.log(`${label}: http://127.0.0.1:${port} · Dữ liệu mẫu: README.md`);
  }
  console.log("");
});
