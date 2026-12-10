/**
 * Chooses (or changes) the admin password. Typed characters are not shown.
 * Usage: npm run mot-de-passe
 */
import { join, resolve } from "node:path";
import { stdin, stdout } from "node:process";
import { MIN_PASSWORD_LENGTH, setAdminPassword } from "../server/auth.ts";
import { openDb } from "../server/db.ts";

function ask(question: string): Promise<string> {
  return new Promise((done, fail) => {
    if (!stdin.isTTY) {
      let data = "";
      stdin.setEncoding("utf8");
      stdin.on("data", d => (data += d));
      stdin.on("end", () => done(data.split(/\r?\n/)[0] ?? ""));
      stdin.on("error", fail);
      return;
    }
    stdout.write(question);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const onData = (ch: string) => {
      if (ch === "\r" || ch === "\n") {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.off("data", onData);
        stdout.write("\n");
        done(value);
      } else if (ch === "\u0003") {
        stdout.write("\n");
        process.exit(1);
      } else if (ch === "\u007f" || ch === "\b") {
        value = value.slice(0, -1);
      } else {
        value += ch;
      }
    };
    stdin.on("data", onData);
  });
}

const db = openDb(join(resolve(process.env.DATA_DIR ?? "./data"), "boutique.db"));
const first = await ask(`Nouveau mot de passe admin (${MIN_PASSWORD_LENGTH} caractères minimum) : `);
if (stdin.isTTY) {
  const again = await ask("Retape-le : ");
  if (again !== first) {
    console.error("Les deux saisies sont différentes. Rien n’a changé.");
    process.exit(1);
  }
}
try {
  setAdminPassword(db, first);
  console.log("Mot de passe enregistré. Les sessions ouvertes ont été fermées.");
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}
