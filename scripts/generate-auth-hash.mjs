import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { pbkdf2Sync, randomBytes } from "node:crypto";

const ITERATIONS = 210_000;
const rl = createInterface({ input: stdin, output: stdout });

function makeHash(pin) {
  if (!/^\d{4,12}$/.test(pin)) {
    throw new Error("PIN harus 4 sampai 12 angka.");
  }
  const salt = randomBytes(16);
  const derived = pbkdf2Sync(pin, salt, ITERATIONS, 32, "sha256");
  const b64url = (value) => value.toString("base64url");
  return [
    "pbkdf2-sha256",
    String(ITERATIONS),
    b64url(salt),
    b64url(derived),
  ].join("$");
}

try {
  stdout.write("Pembuat hash PIN FAST ABSENSI (proses berjalan di komputer Anda).\n");
  stdout.write("Jangan gunakan PIN yang sama untuk Admin dan Manager.\n");
  const adminPin = await rl.question("Masukkan PIN Admin baru (4-12 angka): ");
  const managerPin = await rl.question("Masukkan PIN Manager baru (4-12 angka): ");
  if (adminPin === managerPin) {
    throw new Error("PIN Admin dan Manager harus berbeda.");
  }

  const adminHash = makeHash(adminPin);
  const managerHash = makeHash(managerPin);
  stdout.write("\nSalin masing-masing hash ke GitHub Actions staging secrets.\n");
  stdout.write("\nFAST_ABSENSI_ADMIN_PIN_HASH\n" + adminHash + "\n");
  stdout.write("\nFAST_ABSENSI_MANAGER_PIN_HASH\n" + managerHash + "\n");
  stdout.write("\nHash bukan PIN asli. Jangan commit hash ini ke repository atau kirim ke chat.\n");
} catch (error) {
  stdout.write("Gagal: " + (error instanceof Error ? error.message : "input tidak valid") + "\n");
  process.exitCode = 1;
} finally {
  rl.close();
}
