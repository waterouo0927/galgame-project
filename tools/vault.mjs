import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

export const vault = resolve(process.env.GALGAME_VAULT ||
  join(process.env.LOCALAPPDATA || homedir(), "AfterSchoolVN"));

function dpapi(action, data) {
  const command = `
    $ErrorActionPreference = 'Stop'
    Add-Type -AssemblyName System.Security
    $bytes = [Convert]::FromBase64String([Console]::ReadLine())
    $result = [Security.Cryptography.ProtectedData]::${action}($bytes, $null, 'CurrentUser')
    [Console]::Write([Convert]::ToBase64String($result))
  `;
  const shell = join(process.env.SystemRoot, "System32/WindowsPowerShell/v1.0/powershell.exe");
  const value = execFileSync(shell, ["-NoProfile", "-NonInteractive", "-Command", command], {
    input: data.toString("base64") + "\n", encoding: "utf8", windowsHide: true
  });
  return Buffer.from(value, "base64");
}

export function keyForVault(create = false, filename = "owner.dpapi") {
  const secret = filename === "owner.dpapi" ? process.env.GALGAME_ASSET_KEY : process.env.VN_MEDIA_KEY;
  if (secret) {
    if (!/^[a-f0-9]{64}$/i.test(secret)) throw Error("GALGAME_ASSET_KEY 應為 32 位元組的十六進位字串");
    return Buffer.from(secret, "hex");
  }
  const path = join(vault, filename);
  if (existsSync(path)) return dpapi("Unprotect", readFileSync(path));
  if (!create || process.platform !== "win32") throw Error("找不到素材金鑰，請查看 README.md。");
  const key = randomBytes(32);
  mkdirSync(vault, { recursive: true });
  writeFileSync(path, dpapi("Protect", key), { flag: "wx" });
  return key;
}

export function seal(key, scene, clip) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, nonce);
  cipher.setAAD(Buffer.from(`after-school/v1/${scene}`));
  const bytes = Buffer.concat([cipher.update(clip), cipher.final()]);
  return Buffer.concat([nonce, cipher.getAuthTag(), bytes]);
}

export function unseal(key, scene, bytes) {
  const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
  decipher.setAAD(Buffer.from(`after-school/v1/${scene}`));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]);
}
